import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { crearAviso } from "../src/interfaz/aviso";
import { crearSelector } from "../src/interfaz/idioma";
import type { Idioma } from "../src/red/tipos";
import { hablarEn } from "../src/textos";
import { TEXTOS } from "../src/textos/todos";
import { renglonesDe } from "./letra";
import { pagina, type Elemento } from "./pantalla-de-mentira";

// La primera pantalla: qué se lee antes de empezar y cómo se elige el idioma.

const leer = (ruta: string) => readFileSync(new URL(`../${ruta}`, import.meta.url), "utf8");
const css = leer("src/interfaz/estilos.css");
const DOS: Idioma[] = ["es", "en"];

let bajo: number[];
let direccion: { hash: string; pathname: string; search: string };
let quedo: string[];

beforeEach(() => {
  hablarEn(TEXTOS.es);
  [bajo, quedo] = [[], []];
  direccion = { hash: "", pathname: "/blue-handed/", search: "" };
  pagina.activeElement = null;
  vi.stubGlobal("document", pagina);
  vi.stubGlobal("window", {
    location: direccion,
    history: { replaceState: (_: unknown, __: string, donde: string) => quedo.push(donde) },
    scrollBy: (_: number, cuanto: number) => bajo.push(cuanto),
  });
});

describe.each(DOS)("el aviso de la IA, en %s", (idioma) => {
  const { breve, mas, aviso, avisoConVoz } = TEXTOS[idioma].interfaz.inicio;
  const armar = (conVoz = false) => {
    hablarEn(TEXTOS[idioma]);
    const [corto, abrir, entero] = (crearAviso(conVoz) as unknown as Elemento).hijos as [Elemento, Elemento, Elemento];
    // Lo que se despliega va arriba, así que empuja al botón para abajo.
    Object.assign(abrir, { getBoundingClientRect: () => ({ top: entero.hidden ? 400 : 540 }) });
    return { corto, abrir, entero };
  };

  it("sin tocar nada dice que Norma es una IA y que no hay que darle el nombre", () => {
    const { corto, entero } = armar();
    expect(corto.textContent).toBe(breve);
    expect(corto.hidden).toBe(false);
    expect(breve).toMatch(idioma === "es" ? /^Norma es una IA\. No le digas tu nombre\.$/ : /^Norma is an AI\. Don't tell her your name\.$/);
    expect(entero.hidden).toBe(true);
    // Con la letra normal entra en un renglón en el celular más chico.
    expect(renglonesDe(breve, 16, 320 - 2 * (10 + 7 + 10))).toBe(1);
  });

  it("lo demás se abre y se cierra con un botón, que dice cómo está", () => {
    const { abrir, entero } = armar();
    expect([abrir.etiqueta, abrir.textContent, abrir.getAttribute("aria-controls")]).toEqual(["button", mas, entero.getAttribute("id")]);
    for (const abierto of [true, false, true]) {
      abrir.avisar("click");
      expect([abrir.getAttribute("aria-expanded"), entero.hidden]).toEqual([String(abierto), !abierto]);
    }
  });

  it("de la voz habla solo si se puede hablar", () => {
    expect(armar(false).entero.textContent).toBe(aviso);
    expect(armar(true).entero.textContent).toBe(avisoConVoz);
  });

  it("al abrirse, el botón queda abajo del dedo", () => {
    const { abrir } = armar();
    abrir.avisar("click");
    abrir.avisar("click");
    expect(bajo).toEqual([140, -140]);
  });
});

describe("el texto de la primera pantalla", () => {
  it("dice quién es quien juega: la cinemática no tiene texto", () => {
    expect(TEXTOS.es.interfaz.inicio.bajada).toBe("Comienza la hora de plástica. Vos sos Juli y te sentás con Bruno.");
    // Es el mismo que lee primero quien saltea la cinemática.
    for (const idioma of DOS) expect(TEXTOS[idioma].interfaz.inicio.bajada).toBe(TEXTOS[idioma].charla.paraJugar.textos[0]);
  });
});

describe("cómo se despliega", () => {
  it("hacia arriba, con una flecha que da vuelta", () => {
    expect(css).toMatch(/\.entero \{[^}]*order: -1;/);
    const [cerrada, abierta] = [/\.mas::after \{[^}]*clip-path: polygon\(([^;]+)\);/, /\.mas\[aria-expanded="true"\]::after \{[^}]*clip-path: polygon\(([^;]+)\);/].map((patron) => patron.exec(css)![1]);
    expect(cerrada).toMatch(/^50% 0,/);
    expect(abierta).toMatch(/50% 100%$/);
    expect(css).toMatch(/\.mas \{[^}]*min-height: 44px;/);
  });

  it("nada que esté escondido se ve por culpa de los estilos", () => {
    expect(css).toMatch(/\[hidden\] \{\s*display: none !important;/);
  });
});

describe("para elegir el idioma", () => {
  const armar = (idioma: Idioma) => {
    hablarEn(TEXTOS[idioma]);
    const { elemento, retomar } = crearSelector();
    const nav = elemento as unknown as Elemento;
    return { nav, links: nav.hijos as Elemento[], retomar };
  };

  it("están los dos, en el mismo orden, cada uno escrito en su idioma", () => {
    for (const idioma of DOS) {
      const { nav, links } = armar(idioma);
      expect([nav.etiqueta, nav.getAttribute("aria-label")]).toEqual(["nav", { es: "Idioma", en: "Language" }[idioma]]);
      expect(links.map((link) => [link.etiqueta, link.textContent, link.getAttribute("lang")])).toEqual([["a", "Español", "es-AR"], ["a", "English", "en-US"]]);
    }
  });

  it("dice cuál es el de ahora, y no solo con el color", () => {
    for (const idioma of DOS) expect(armar(idioma).links.map((link) => link.getAttribute("aria-current"))).toEqual(DOS.map((otro) => (otro === idioma ? "page" : null)));
    // Además del papel lleva una barra abajo.
    expect(css).toMatch(/\.idioma \[aria-current\] \{[^}]*100% 4px no-repeat/);
  });

  it("cada uno lleva a la página del otro, sin salir de la carpeta del juego", () => {
    const base = "https://juanmagelay.github.io/blue-handed/";
    const lleva = (idioma: Idioma, desde: string) => armar(idioma).links.map((link) => new URL(link.getAttribute("href")!, desde).href);
    expect(lleva("es", base)[1]).toBe(`${base}en/#idioma`);
    expect(lleva("en", `${base}en/`)[0]).toBe(`${base}#idioma`);
    // El de ahora no hace nada.
    expect(armar("es").links.map((link) => link.avisar("click"))).toEqual([true, false]);
  });

  it("quien viene de cambiarlo sigue parado ahí, y la dirección queda limpia", () => {
    const { links, retomar } = armar("en");
    retomar();
    expect([pagina.activeElement, quedo]).toEqual([null, []]);
    Object.assign(direccion, { hash: "#idioma", pathname: "/blue-handed/en/" });
    retomar();
    expect(pagina.activeElement).toBe(links[1]);
    expect(quedo).toEqual(["/blue-handed/en/"]);
  });

  it("no adivina, no redirige y no guarda nada", () => {
    for (const archivo of ["idioma", "aviso"]) expect(leer(`src/interfaz/${archivo}.ts`)).not.toMatch(/navigator|localStorage|sessionStorage|cookie|location\.(?:href|assign|replace)/);
    for (const archivo of ["index.html", "en/index.html"]) expect(leer(archivo)).not.toMatch(/http-equiv="refresh"/);
  });

  it("está solo en la primera pantalla, y se puede tocar con el dedo", () => {
    expect(leer("src/interfaz/juego.ts").match(/crearSelector\(\)/g)).toHaveLength(1);
    expect(css).toMatch(/\.idioma a \{[^}]*min-width: 44px;\s*min-height: 44px;/);
    expect(css).toMatch(/\.idioma a:focus-visible \{[^}]*outline: 3px solid/);
  });

  it("las banderas son dibujos propios, y nunca van sin el nombre", () => {
    for (const bandera of ["argentina", "estados-unidos"]) {
      const svg = leer(`src/interfaz/dibujos/bandera-${bandera}.svg`);
      expect(svg).toMatch(/viewBox="0 0 24 16"/);
      expect(svg).not.toMatch(/<(?:image|script|text)|https?:(?!\/\/www\.w3\.org)/);
    }
  });
});

describe("el logo", () => {
  it("se agranda solo por números enteros, así cada punto queda parejo", () => {
    const veces = [...css.matchAll(/--logo-veces: ([^;]+);/g)].map(([, cuanto]) => cuanto);
    expect(veces).toEqual(["2", "3", "4", "5"]);
    for (const [idioma, archivo] of [["es", "en-espanol"], ["en", "en-ingles"]]) {
      const [, ancho, alto] = /viewBox="0 0 (\d+) (\d+)"/.exec(leer(`src/interfaz/dibujos/logo-${idioma}.svg`))!;
      expect(leer(`src/interfaz/${archivo}.css`)).toContain(`--logo-ancho: ${ancho};`);
      expect(css).toContain(`height: calc(${alto} * var(--lado));`);
    }
  });

  it("el nombre sigue siendo el título para el lector de pantalla", () => {
    expect(leer("src/interfaz/juego.ts")).toMatch(/escena\.ir\("inicio", titulo, \{ visible: true/);
    expect(css).toMatch(/\[data-lugar="inicio"\] h1 \{[^}]*text-indent: 200vw;/);
  });
});
