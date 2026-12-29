import { existsSync, readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BASE, leerServidor, pagina, politica } from "../armado/pagina";
import { ORIGEN } from "../servidor/origen";
import { interfaz } from "../src/textos";
import { fuentes } from "./fuentes";
import { pagina as documento, type Elemento } from "./pantalla-de-mentira";

// La página publicada: qué le deja hacer el navegador, dónde está y a quién le habla.

const leer = (ruta: string) => readFileSync(new URL(`../${ruta}`, import.meta.url), "utf8");
const SERVIDOR = "https://norma.prueba.workers.dev";
const reglas = (servidor: string | null) => new Map(politica(servidor).split("; ").map((regla) => [regla.split(" ")[0], regla.split(" ").slice(1).join(" ")]));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("lo que el navegador le deja hacer", () => {
  it("solo le puede hablar al servidor de Norma, y solo a sus dos rutas", () => {
    expect(reglas(SERVIDOR).get("connect-src")).toBe(`'self' ${SERVIDOR}/api/norma ${SERVIDOR}/api/voz`);
    expect(reglas(null).get("connect-src")).toBe("'self'");
    for (const [regla, permitido] of reglas(SERVIDOR)) if (regla !== "connect-src") expect(permitido, regla).not.toMatch(/\*|https?:/);
    expect(politica(SERVIDOR)).not.toMatch(/\*|unsafe|blob:/);
  });

  it("no puede correr código que no sea del juego ni mandar formularios", () => {
    const politicas = reglas(SERVIDOR);
    expect(politicas.get("default-src")).toBe("'none'");
    for (const regla of ["script-src", "worker-src", "style-src", "font-src"]) expect(politicas.get(regla), regla).toBe("'self'");
    for (const regla of ["base-uri", "form-action"]) expect(politicas.get(regla), regla).toBe("'none'");
  });

  it("la política va arriba de todo, antes de cualquier cosa que tenga que controlar", () => {
    const { transformIndexHtml } = pagina(SERVIDOR) as unknown as { transformIndexHtml: (html: string) => string };
    const html = transformIndexHtml(leer("index.html"));
    const [antes, despues] = html.split('<meta http-equiv="Content-Security-Policy"');
    expect(antes).not.toMatch(/<(?:script|link|style|img)/);
    expect(despues).toContain('<meta name="referrer" content="no-referrer" />');
    expect(() => transformIndexHtml("<html></html>")).toThrow();
  });

  it("le alcanza con eso: nada en línea, nada armado como código y ningún archivo de afuera", () => {
    const html = leer("index.html");
    expect(html).not.toMatch(/<script(?![^>]*\bsrc="\/)|<style|\sstyle=|\son\w+=/);
    // Las únicas direcciones enteras son las de la misma página, para quien la comparte.
    for (const [direccion] of html.matchAll(/https?:[^"]*/g)) expect(direccion).toMatch(new RegExp(`^${ORIGEN}${BASE}`));
    for (const [archivo, texto] of fuentes("src")) {
      expect(texto, archivo).not.toMatch(/\beval\(|new Function\(|createObjectURL|innerHTML|outerHTML|insertAdjacentHTML|document\.write|setAttribute\("style"|serviceWorker/);
      expect(texto, archivo).not.toMatch(/(?:fetch|import)\(\s*["'`]https?:/);
    }
  });
});

describe("dónde está publicada", () => {
  it("la carpeta, los links para compartir y lo que acepta el servidor son la misma dirección", () => {
    expect(ORIGEN + BASE).toBe("https://juanmagelay.github.io/blue-handed/");
    const html = leer("index.html");
    expect(html).toContain(`<link rel="canonical" href="${ORIGEN}${BASE}" />`);
    const [, imagen] = new RegExp(`og:image" content="${ORIGEN}${BASE}([^"]+)"`).exec(html)!;
    expect(existsSync(new URL(`../public/${imagen}`, import.meta.url))).toBe(true);
  });

  it("ningún archivo se pide desde la raíz, que es el portfolio", () => {
    for (const [archivo, texto] of fuentes("src")) expect(texto, archivo).not.toMatch(/["'`(]\/(?:personajes|voces|assets|src)\//);
    for (const css of ["estilos", "ambiente"]) expect(leer(`src/interfaz/${css}.css`)).not.toMatch(/url\(["']?(?!["']?\.\/)/);
  });
});

describe("la dirección del servidor", () => {
  it("tiene que ser solo la dirección, con https", () => {
    expect(leerServidor(`${SERVIDOR}/`)).toBe(SERVIDOR);
    expect(leerServidor(` ${SERVIDOR} `)).toBe(SERVIDOR);
    for (const nada of [undefined, "", "  "]) expect(leerServidor(nada)).toBeNull();
  });

  it.each(["http://norma.prueba", `${SERVIDOR}/secreto/norma`, `${SERVIDOR}/?a=b`, `${SERVIDOR}/#a`, "https://alguien:clave@norma.prueba", "javascript:alert(1)", "norma"])(
    "si trae algo más no se arma, y el error no lo muestra: %s",
    (valor) => {
      let mensaje = "";
      try {
        leerServidor(valor);
      } catch (error) {
        mensaje = String(error);
      }
      expect(mensaje).toMatch(/SERVIDOR_DE_NORMA/);
      expect(mensaje).not.toContain(valor);
    },
  );
});

describe("a quién le habla", () => {
  const abrir = async (servidor: string) => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("SERVIDOR", servidor);
    vi.resetModules();
    const fue = vi.fn(async (_direccion: string, _opciones: RequestInit) => Response.json({ hay: true }));
    vi.stubGlobal("fetch", fue);
    const [norma, voz] = await Promise.all([import("../src/red/norma"), import("../src/red/voz")]);
    const partida = { bruno: "duda", turnos: [] } as const;
    const pedir = async () => [
      await norma.hablarConNorma({ ...partida, turnos: [], mensaje: "hola" }),
      await voz.hayVoz(),
      await voz.pasarATexto({ ...partida, turnos: [] }, new Blob(["x"]), new AbortController().signal),
    ];
    return { fue, pedir };
  };

  it("al servidor con el que se armó, sin cookies y sin decir desde dónde", async () => {
    const { fue, pedir } = await abrir(SERVIDOR);
    await pedir();
    expect(fue.mock.calls.map(([direccion]) => direccion)).toEqual([`${SERVIDOR}/api/norma`, `${SERVIDOR}/api/voz`, `${SERVIDOR}/api/voz`]);
    for (const [, opciones] of fue.mock.calls) expect(opciones).toMatchObject({ credentials: "omit", referrerPolicy: "no-referrer" });
  });

  it("si se armó sin servidor no pide nada: quedan las respuestas sugeridas, sin micrófono", async () => {
    const { fue, pedir } = await abrir("");
    expect(await pedir()).toEqual([{ falla: "sin_ia" }, false, { falla: "sin_ia" }]);
    expect(fue).not.toHaveBeenCalled();
  });

  it("la voz que pesa, la de lo que inventa Norma, se baja solo si hay quien conteste", () => {
    expect(leer("src/interfaz/juego.ts")).toMatch(/\.then\(async \(\) => \(await contesta\) && bajarLaVoz\(\)\)/);
    expect(leer("src/interfaz/juego.ts").match(/bajarLaVoz\(/g)).toHaveLength(1);
  });
});

describe("si alguien la mete adentro de otra página", () => {
  const abrirEn = async (adentro: boolean) => {
    const yo = { location: { origin: ORIGEN, pathname: BASE, href: `${ORIGEN}${BASE}?a=b#c` } } as Record<string, unknown>;
    yo.self = yo;
    yo.top = adentro ? {} : yo;
    vi.stubGlobal("window", yo);
    vi.stubGlobal("document", documento);
    return import("../src/interfaz/afuera");
  };

  it("se da cuenta, y sola no se confunde", async () => {
    expect((await abrirEn(true)).estaAdentroDeOtra()).toBe(true);
    expect((await abrirEn(false)).estaAdentroDeOtra()).toBe(false);
  });

  it("no arranca: muestra solo un link para abrirla en su propia página", async () => {
    const { mandarAfuera } = await abrirEn(true);
    let quedo: Elemento[] = [];
    mandarAfuera({ replaceChildren: (...hijos: Elemento[]) => (quedo = hijos) } as unknown as HTMLElement);
    const [texto, link] = quedo[0]!.hijos as Elemento[];
    expect(texto!.textContent).toBe(interfaz.adentroDeOtra.texto);
    expect([link!.etiqueta, link!.getAttribute("href"), link!.getAttribute("target"), link!.getAttribute("rel")]).toEqual(["a", `${ORIGEN}${BASE}`, "_blank", "noopener noreferrer"]);
    expect(leer("src/main.ts")).toMatch(/if \(estaAdentroDeOtra\(\)\) mandarAfuera\(raiz\);\n\s+else void iniciar\(raiz\);/);
  });
});

describe("cómo se publica", () => {
  const flujo = leer(".github/workflows/publicar.yml");

  it("usa solo acciones de GitHub, fijadas a un commit exacto", () => {
    const acciones = [...flujo.matchAll(/uses: (.+)/g)].map(([, cual]) => cual!);
    expect(acciones).toHaveLength(4);
    for (const accion of acciones) expect(accion).toMatch(/^actions\/[\w-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
    expect(readdirSync(new URL("../.github/workflows", import.meta.url))).toEqual(["publicar.yml"]);
  });

  it("no tiene claves, y cada parte tiene solo los permisos que usa", () => {
    expect(flujo).not.toMatch(/secrets\.|write-all|pull_request/);
    expect(flujo).toMatch(/^permissions: \{\}$/m);
    expect([...flujo.matchAll(/^ +([\w-]+): (?:read|write)$/gm)].map(([todo]) => todo.trim())).toEqual(["contents: read", "pages: write", "id-token: write"]);
  });

  it("prueba antes de armar, y publica solo si todo salió bien", () => {
    const [prueba, arma, sube, publica] = ["npm test", "npm run build", "upload-pages-artifact@", "deploy-pages@"].map((paso) => flujo.indexOf(paso));
    expect(prueba).toBeGreaterThan(0);
    expect([prueba! < arma!, arma! < sube!, sube! < publica!]).toEqual([true, true, true]);
    expect(flujo).toMatch(/needs: armar/);
    expect(flujo).not.toMatch(/continue-on-error|if: *always/);
  });

  it("la página se arma sin nada del servidor, y el servidor no se arma sin las instrucciones", () => {
    const [deLaPagina, deDesarrollo] = leer("vite.config.ts").split("  // Se carga recién acá");
    expect(deLaPagina!.split("export default")[1]).not.toMatch(/norma\(|cloudflare\(|CARPETA_|DE_PRUEBA/);
    expect(deDesarrollo).toMatch(/OIDO_DE_PRUEBA[^]*NORMA_DE_PRUEBA/);
    // Desarrollar no pide iniciar sesión en Cloudflare ni gasta cupo.
    expect(deDesarrollo).toMatch(/remoteBindings: false/);
    expect(leer("vite.servidor.config.ts")).toMatch(/oidoRemoto: null, normaRemota: null, obligatorias: true/);
    expect(leer("vite.servidor.config.ts")).not.toMatch(/DE_PRUEBA/);
  });
});
