import { readFileSync } from "node:fs";

// Lee los estilos y hace las cuentas que haría un navegador, para saber cuánto mide cada cosa en cada pantalla.

const leerCss = (nombre: string) => readFileSync(new URL(`../src/interfaz/${nombre}.css`, import.meta.url), "utf8").replace(/\/\*[^]*?\*\//g, "");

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
export const REGLAS = leer(leerCss("estilos"));
// Los fondos, y dónde está Norma en cada uno.
export const DEL_AMBIENTE = leer(leerCss("ambiente"));

// ---------- Una pantalla

export interface Pantalla {
  ancho: number;
  alto: number;
  // Lo que mide la letra elegida en el navegador: 16, o 32 si está al 200%.
  letra: number;
  // Puntos de la pantalla por cada uno de los que se cuentan acá.
  puntos: number;
}

export const aPuntos = (valor: string, { letra }: Pantalla) => parseFloat(valor) * (valor.endsWith("rem") ? letra : 1);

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
    if (que === "max-aspect-ratio") return p.ancho <= p.alto;
    if (que === "pointer" || que === "hover") return true;
    if (que === "forced-colors" || que === "prefers-reduced-motion") return false;
    throw new Error(`La prueba no conoce ${condicion}`);
  });
}

// Lo que le toca a un elemento: gana la última regla, y los selectores van de menos a más fuerte.
const YA_LEIDOS = new Map<string, Record<string, string>>();
export function estilo(p: Pantalla, ...selectores: string[]): Record<string, string> {
  const cual = [p.ancho, p.alto, p.letra, p.puntos, ...selectores].join("|");
  if (!YA_LEIDOS.has(cual)) YA_LEIDOS.set(cual, estiloEn(REGLAS, p, ...selectores));
  return { ...YA_LEIDOS.get(cual)! };
}
export function estiloEn(reglas: Regla[], p: Pantalla, ...selectores: string[]): Record<string, string> {
  const suyo: Record<string, string> = {};
  for (const selector of selectores)
    for (const { condiciones, selectores: tiene, propiedades } of reglas)
      if (tiene.includes(selector) && condiciones.every((condicion) => vale(condicion, p))) Object.assign(suyo, Object.fromEntries(propiedades));
  return suyo;
}

// Cuánto da una medida con sus cuentas adentro: "max(44px, 1.25 * var(--letra) + 14px)".
export function medida(valor: string, p: Pantalla, variables: Record<string, string> = estilo(p, ":root")): number {
  let cuenta = valor;
  while (cuenta.includes("var(")) {
    cuenta = cuenta.replace(/var\((--[\w-]+)(?:, ([^()]+))?\)/g, (_, nombre: string, otra?: string) => {
      const suya = variables[nombre] ?? otra;
      if (suya === undefined) throw new Error(`Falta ${nombre}`);
      return `(${suya})`;
    });
  }
  const UNIDADES: Record<string, number> = { rem: p.letra, px: 1, vw: p.ancho / 100, vh: p.alto / 100, dvh: p.alto / 100 };
  cuenta = cuenta
    .replace(/env\([^()]+\)/g, "0")
    .replace(/([\d.]+)(rem|px|dvh|vw|vh)\b/g, (_, cuanto: string, unidad: string) => `(${cuanto} * ${UNIDADES[unidad]})`)
    .replace(/\bcalc\(/g, "(")
    .replace(/\b(min|max)\(/g, "Math.$1(");
  if (/[^\d\s.()+\-*/,e]/.test(cuenta.replace(/Math\.(?:min|max)|clamp/g, ""))) throw new Error(`La prueba no sabe hacer ${valor}`);
  return new Function("clamp", `return ${cuenta}`)((menos: number, justo: number, mas: number) => Math.max(menos, Math.min(justo, mas)));
}

export const TAMANOS: [ancho: number, alto: number][] = [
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
