import { existsSync, readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BASE, leerServidor, pagina, politica } from "../armado/pagina";
import { ORIGEN } from "../servidor/origen";
import { interfaz } from "../src/textos";
import { TEXTOS } from "../src/textos/todos";
import { enEspanol } from "./en-espanol";
import { fuentes } from "./fuentes";
import { pagina as documento, type Elemento } from "./pantalla-de-mentira";

// La página publicada: qué le deja hacer el navegador, dónde está y a quién le habla.

const leer = (ruta: string) => readFileSync(new URL(`../${ruta}`, import.meta.url), "utf8");
const PAGINAS = ["index.html", "en/index.html"];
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

  it.each(PAGINAS)("en %s, la política va arriba de todo, antes de cualquier cosa que tenga que controlar", (cual) => {
    const { transformIndexHtml } = pagina(SERVIDOR) as unknown as { transformIndexHtml: (html: string) => string };
    const html = transformIndexHtml(leer(cual));
    const [antes, despues] = html.split('<meta http-equiv="Content-Security-Policy"');
    expect(antes).not.toMatch(/<(?:script|link|style|img)/);
    expect(despues).toContain('<meta name="referrer" content="no-referrer" />');
    expect(() => transformIndexHtml("<html></html>")).toThrow();
  });

  it.each(PAGINAS)("a %s le alcanza con eso: nada en línea, nada armado como código y ningún archivo de afuera", (cual) => {
    const html = leer(cual);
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
  });

  it("cada idioma tiene su página, con su título, su descripción y su imagen", () => {
    const que = (cual: string) => {
      const html = leer(cual);
      const de = (patron: RegExp) => patron.exec(html)?.[1];
      const dice = (nombre: string) => de(new RegExp(`<meta (?:name|property)="${nombre}" content="([^"]+)"`));
      expect(dice("og:title"), cual).toBe(de(/<title>([^<]+)</));
      expect(dice("og:description"), cual).toBe(dice("description"));
      expect(dice("og:url"), cual).toBe(de(/rel="canonical" href="([^"]+)"/));
      expect(existsSync(new URL(`../public/${dice("og:image")!.replace(ORIGEN + BASE, "")}`, import.meta.url)), cual).toBe(true);
      return [de(/<html lang="([^"]+)"/), de(/<title>([^<]+)</), dice("og:url"), de(/src="\/src\/([^"]+)"/)];
    };
    expect(PAGINAS.map(que)).toEqual([
      ["es-AR", TEXTOS.es.interfaz.inicio.titulo, `${ORIGEN}${BASE}`, "main.ts"],
      ["en-US", TEXTOS.en.interfaz.inicio.titulo, `${ORIGEN}${BASE}en/`, "main-en.ts"],
    ]);
    expect(leer("en/index.html").replace(/<!--[^]*?-->/g, "")).not.toMatch(/[áéíóúñ¿¡]|Manos|Directora/);
  });

  it("las dos se señalan entre sí, igual en las dos", () => {
    const senas = PAGINAS.map((cual) => [...leer(cual).matchAll(/rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map(([, lang, href]) => [lang, href]));
    expect(senas[0]).toEqual([["es", `${ORIGEN}${BASE}`], ["en", `${ORIGEN}${BASE}en/`], ["x-default", `${ORIGEN}${BASE}en/`]]);
    expect(senas[1]).toEqual(senas[0]);
  });

  it("cada página trae solo los textos, las voces y los dibujos de su idioma", () => {
    expect(leer("src/main.ts")).not.toMatch(/\/en[/"]|en-ingles/);
    expect(leer("src/main-en.ts")).not.toMatch(/\/es[/"]|en-espanol/);
    // Lo que comparten no trae ninguno. Las reglas que leen lo que escribe Juli van las dos: un daño real se busca en los dos.
    for (const [archivo, texto] of fuentes("src")) {
      if (/\/(?:es|en)\/|main|textos\/(?:todos|lector|tipos)\.ts/.test(archivo)) continue;
      expect(texto, archivo).not.toMatch(/^import (?!type).*from "[^"]*\/(?:(?:es|en)(?:\/[^"]*)?|todos)"/m);
    }
    for (const css of ["estilos", "ambiente"]) expect(leer(`src/interfaz/${css}.css`)).not.toMatch(/url\("[^"]*(?:cuaderno-|logo)/);
    const [es, en] = ["en-espanol", "en-ingles"].map((css) => [...leer(`src/interfaz/${css}.css`).matchAll(/(--[\w-]+): (?:url\("([^"]+)"\)|\d+);/g)].map(([, nombre, donde]) => [nombre, donde]));
    expect(es!.map(([nombre]) => nombre)).toEqual(en!.map(([nombre]) => nombre));
    for (const [nombre, donde] of [...es!, ...en!]) if (donde) expect(existsSync(new URL(`../src/interfaz/${donde}`, import.meta.url)), nombre).toBe(true);
    for (const [i, [nombre, donde]] of es!.entries()) if (donde) expect(en![i]![1], nombre).not.toBe(donde);
  });

  it("ningún archivo se pide desde la raíz, que es el portfolio", () => {
    for (const [archivo, texto] of fuentes("src")) expect(texto, archivo).not.toMatch(/["'`(]\/(?:personajes|voces|assets|src)\//);
    for (const css of ["estilos", "ambiente", "en-espanol", "en-ingles"]) expect(leer(`src/interfaz/${css}.css`)).not.toMatch(/url\(["']?(?!["']?\.\/)/);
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
    const partida = { idioma: "es", bruno: "duda", turnos: [] } as const;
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
    await enEspanol();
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
    expect(leer("src/arrancar.ts")).toMatch(/if \(estaAdentroDeOtra\(\)\) mandarAfuera\(raiz\);\n\s+else void iniciar\(raiz\);/);
    // Las dos páginas arrancan por ahí, y no hacen nada más.
    for (const pagina of ["main", "main-en"]) expect(leer(`src/${pagina}.ts`).replace(/^import .*$/gm, "").trim()).toBe("arrancar(textos, voces);");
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
