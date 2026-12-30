import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { interfaz } from "../src/textos";
import { TEXTOS } from "../src/textos/todos";
import { anchoDe, renglonesDe } from "./letra";

// El campo, enviar y el micrófono van siempre en el mismo renglón, enteros y en ese orden.
// Una vez el campo empujó al botón de enviar afuera de la pantalla de un celular. Esto lee los estilos y hace la cuenta.

const css = readFileSync(new URL("../src/interfaz/estilos.css", import.meta.url), "utf8").replace(/\/\*[^]*?\*\//g, "");

interface Regla {
  condiciones: string[];
  selectores: string[];
  propiedades: [string, string][];
}

// Separa por comas, sin cortar adentro de un paréntesis.
const porComas = (texto: string) => texto.split(/,(?![^(]*\))/).map((parte) => parte.trim().replace(/\s+/g, " "));

function leer(texto: string, condiciones: string[] = []): Regla[] {
  const reglas: Regla[] = [];
  let i = 0;
  while (i < texto.length) {
    const abre = texto.indexOf("{", i);
    if (abre < 0) break;
    let hondo = 1;
    let cierra = abre + 1;
    for (; hondo; cierra++) hondo += texto[cierra] === "{" ? 1 : texto[cierra] === "}" ? -1 : 0;
    const antes = texto.slice(i, abre).trim();
    const adentro = texto.slice(abre + 1, cierra - 1);
    if (/^@(?:media|supports)/.test(antes)) reglas.push(...leer(adentro, [...condiciones, antes]));
    else if (!antes.startsWith("@")) {
      const propiedades = adentro.split(/;(?![^(]*\))/).flatMap((linea): [string, string][] => {
        const [, nombre, valor] = linea.match(/^\s*([\w-]+)\s*:\s*([^]+?)\s*$/) ?? [];
        return nombre ? [[nombre, valor!.replace(/\s+/g, " ")]] : [];
      });
      reglas.push({ condiciones, selectores: porComas(antes), propiedades });
    }
    i = cierra;
  }
  return reglas;
}
const REGLAS = leer(css);

// ---------- Una pantalla

interface Pantalla {
  ancho: number;
  alto: number;
  // Lo que mide la letra elegida en el navegador: 16, o 32 si está al 200%.
  letra: number;
  // Puntos de la pantalla por cada uno de los que se cuentan acá.
  puntos: number;
}

const aPuntos = (valor: string, { letra }: Pantalla) => parseFloat(valor) * (valor.endsWith("rem") ? letra : 1);

function vale(condicion: string, p: Pantalla): boolean {
  if (condicion.startsWith("@supports")) return true;
  return [...condicion.matchAll(/\(([\w-]+): ([^)]+)\)/g)].every(([, que, cuanto]) => {
    const valor = aPuntos(cuanto!, p);
    if (que === "max-width") return p.ancho <= valor;
    if (que === "min-width") return p.ancho >= valor;
    if (que === "max-height") return p.alto <= valor;
    if (que === "min-height") return p.alto >= valor;
    if (que === "max-resolution") return p.puntos <= valor;
    if (que === "min-aspect-ratio") return p.ancho >= p.alto;
    if (que === "pointer" || que === "hover") return true;
    if (que === "forced-colors" || que === "prefers-reduced-motion") return false;
    throw new Error(`La prueba no conoce ${condicion}`);
  });
}

// Lo que le toca a un elemento: gana la última regla, y los selectores van de menos a más fuerte.
function estilo(p: Pantalla, ...selectores: string[]): Record<string, string> {
  const suyo: Record<string, string> = {};
  for (const selector of selectores)
    for (const { condiciones, selectores: tiene, propiedades } of REGLAS)
      if (tiene.includes(selector) && condiciones.every((condicion) => vale(condicion, p))) Object.assign(suyo, Object.fromEntries(propiedades));
  return suyo;
}

// La cuenta completa del renglón, con las medidas que dicen los estilos.
function medir(p: Pantalla) {
  const raiz = estilo(p, ":root");
  const conVoz = estilo(p, ":root:has(.con-voz)");
  const caja = estilo(p, ".caja");
  const [, costado = caja.padding!] = caja.padding!.split(" ");
  const campo = estilo(p, ".escribir input");
  const [, adentroDelCampo] = campo.padding!.split(" ");
  const margen = aPuntos(raiz["--margen"]!, p);
  const borde = parseFloat(caja.border!);
  const relleno = parseFloat(caja["padding-inline"] ?? costado);
  const boton = estilo(p, ".enviar");
  const microfono = estilo(p, ".enviar", ".microfono");
  const hueco = parseFloat(estilo(p, ".escribir").gap!);
  const letra = aPuntos(raiz["--letra"]!, p);
  const deBotones = [boton, microfono].map(({ flex }) => parseFloat(flex!.split(" ")[2]!));
  const lugar = Math.min(p.ancho - 2 * margen, aPuntos(raiz["--ancho"]!, p)) - 2 * (borde + relleno);
  const pide = aPuntos(campo.width!, p) + deBotones[0]! + deBotones[1]! + 2 * hueco;
  // La caja no pasa del lugar que hay, y el campo se queda con lo que dejan los botones.
  const ancho = Math.min(lugar, pide);
  const delCampo = ancho - deBotones[0]! - deBotones[1]! - 2 * hueco;
  const enElCampo = delCampo - 2 * (parseFloat(campo.border!) + parseFloat(adentroDelCampo!));
  return {
    letra,
    lugar,
    ancho,
    delCampo,
    enElCampo,
    deBotones,
    altos: [boton, microfono].map((cual) => parseFloat(cual["min-height"]!)),
    letraDeAvisos: aPuntos(estilo(p, ".estado")["font-size"]!, p),
    // Los renglones que se guardan para los avisos.
    guardado: (parseFloat(conVoz["--alto-avisos"]!.match(/([\d.]+)rem/)![1]!) * p.letra) / (aPuntos(estilo(p, ".estado")["font-size"]!, p) * 1.25),
  };
}

const TAMANOS: [ancho: number, alto: number][] = [
  // Celulares parados
  [320, 568], [360, 640], [390, 844], [430, 932],
  // Celulares acostados
  [667, 375], [844, 390],
  // Tabletas
  [768, 1024], [1024, 768],
  // Computadoras
  [1366, 768], [1440, 900], [1920, 1080],
  // El teclado en pantalla no cambia el ancho. En algunos celulares sí cambia el alto.
  [320, 300], [360, 340], [390, 480], [430, 540], [667, 180], [844, 190],
];
const PANTALLAS = TAMANOS.flatMap(([ancho, alto]) =>
  [16, 32].flatMap((letra) => [1, 2].map((puntos) => [`${ancho} x ${alto}, letra al ${(letra / 16) * 100}%, ${puntos} por punto`, { ancho, alto, letra, puntos }] as const)),
);

describe("el campo y los dos botones, en un solo renglón", () => {
  it.each(PANTALLAS)("entran en %s", (_, pantalla) => {
    const { deBotones, altos, delCampo, enElCampo, letra, ancho } = medir(pantalla);
    // Los botones miden siempre lo mismo y se pueden tocar con el dedo.
    expect(deBotones).toEqual([52, 52]);
    expect(Math.min(...deBotones, ...altos)).toBeGreaterThanOrEqual(44);
    // En el campo tienen que verse unas cuantas letras mientras se escribe, y en total no se pasa.
    expect(enElCampo).toBeGreaterThan(anchoDe("no fui", letra));
    expect(delCampo + deBotones[0]! + deBotones[1]! + 16).toBeLessThanOrEqual(ancho + 0.001);
    expect(ancho).toBeLessThan(pantalla.ancho);
    // Con menos de 16, el iPhone agranda la página al tocar el campo.
    expect(letra).toBeGreaterThanOrEqual(16);
    // El texto de ayuda se lee entero con la letra normal.
    if (pantalla.letra === 16) for (const { dialogo } of [interfaz, TEXTOS.en.interfaz]) expect(anchoDe(dialogo.escribir, letra)).toBeLessThanOrEqual(enElCampo);
  });

  it("lo único que se achica es el campo", () => {
    for (const [, pantalla] of PANTALLAS) {
      expect(estilo(pantalla, ".chat")).toMatchObject({ display: "grid", "grid-template-columns": "minmax(0, 1fr)" });
      expect(estilo(pantalla, ".cajas")["grid-template"]).toMatch(/\/ minmax\(0, 1fr\)$/);
      expect(estilo(pantalla, ".cajas")["max-width"]).toBe("100%");
      expect(estilo(pantalla, ".escribir")).toEqual({ position: "relative", display: "flex", gap: "8px" });
      expect(estilo(pantalla, ".escribir input")).toMatchObject({ flex: "1", "min-width": "0" });
      for (const cual of [".enviar", ".microfono"]) expect(estilo(pantalla, cual).flex).toBe("0 0 52px");
    }
  });

  it("la onda de la voz tapa justo el campo, no empuja nada y no toca los botones", () => {
    for (const [nombre, pantalla] of PANTALLAS) {
      const { deBotones, delCampo } = medir(pantalla);
      const onda = estilo(pantalla, ".onda");
      const hueco = parseFloat(estilo(pantalla, ".escribir").gap!);
      expect(onda).toMatchObject({ position: "absolute", inset: `0 ${deBotones[0]! + deBotones[1]! + 2 * hueco}px 0 0` });
      // Cada barra se distingue de la de al lado, también en el celular más chico.
      const adentro = delCampo - 2 * (parseFloat(onda.border!) + parseFloat(onda.padding!.split(" ")[1]!));
      const barra = estilo(pantalla, ".onda i");
      expect(adentro / 40 - parseFloat(barra["margin-right"]!), nombre).toBeGreaterThan(1);
    }
  });

  it("los dos botones son iguales, salvo el dibujo", () => {
    for (const { selectores, propiedades } of REGLAS) {
      const suyas = selectores.filter((selector) => /\.microfono(?![\w-])/.test(selector));
      if (!suyas.length) continue;
      if (selectores.some((selector) => selector.includes(".enviar"))) continue;
      for (const [nombre] of propiedades) expect(["background-image", "background-size"], suyas.join()).toContain(nombre);
    }
    for (const otra of ["", ":hover", ":focus-visible"]) {
      const con = (cual: string) => REGLAS.filter(({ selectores }) => selectores.includes(cual + otra)).length;
      expect(con(".microfono")).toBeGreaterThanOrEqual(con(".enviar"));
    }
  });

  it("nada más los toca: una regla nueva sobre el renglón tiene que pasar por esta prueba", () => {
    const MUEVE = /^(?:display|position|float|order|flex(?!-basis$).*|grid.*|(?:min-|max-)?(?:width|height|inline-size|block-size)|margin.*|padding.*|border(?:-width)?|gap|font(?:-size)?|white-space|transform|zoom|overflow.*|inset.*|top|right|bottom|left|box-sizing|writing-mode|direction|visibility|line-height)$/;
    const CONOCIDAS = [".escribir", ".escribir input", ".enviar", ".microfono", ".principal", ".sugerencia", ".estado", ".estado span", ".estado .visible"];
    for (const { selectores, propiedades } of REGLAS)
      for (const selector of selectores) {
        if (!/\.escribir|\.enviar|\.microfono|\.estado|\binput\b/.test(selector) || CONOCIDAS.includes(selector) || selector === "input") continue;
        expect(propiedades.filter(([nombre]) => MUEVE.test(nombre)), selector).toEqual([]);
      }
  });

  it("un mensaje largo se desplaza adentro del campo, que tiene un solo renglón", () => {
    const campo = readFileSync(new URL("../src/interfaz/campo.ts", import.meta.url), "utf8");
    expect(campo).toMatch(/crear\("input", \{\s+type: "text"/);
    expect(campo).not.toMatch(/textarea|contenteditable/);
    // Y van en este orden.
    expect(campo).toMatch(/\{ class: "escribir" \}, entrada, enviar, microfono\?\.boton/);
  });
});

describe("los avisos del micrófono", () => {
  it("ocupan todos el mismo lugar, así que nada se mueve cuando cambian", () => {
    for (const [, pantalla] of PANTALLAS) {
      expect(estilo(pantalla, ".estado")).toMatchObject({ display: "grid" });
      expect(estilo(pantalla, ".estado span")).toEqual({ "grid-area": "1 / 1", visibility: "hidden" });
      expect(estilo(pantalla, ".estado .visible")).toEqual({ visibility: "visible" });
    }
  });

  it.each(PANTALLAS.filter(([, { letra }]) => letra === 16))("tienen su lugar guardado en %s", (_, pantalla) => {
    const { ancho, lugar, letraDeAvisos, guardado } = medir(pantalla);
    expect(letraDeAvisos).toBeGreaterThanOrEqual(16);
    // La caja se estira hasta el aviso más largo, si hay lugar. Están todos puestos siempre, así que no cambia de ancho.
    expect(estilo(pantalla, ".cajas")).toMatchObject({ width: "fit-content", "max-width": "100%" });
    for (const { voz } of [interfaz, TEXTOS.en.interfaz]) {
      const avisos = Object.values(voz.avisos);
      const deLaCaja = Math.min(lugar, Math.max(ancho, ...avisos.map((aviso) => anchoDe(aviso, letraDeAvisos))));
      for (const aviso of avisos) expect(renglonesDe(aviso, letraDeAvisos, deLaCaja), aviso).toBeLessThanOrEqual(guardado);
    }
  });
});
