import { CONSONANTES, VOCALES, type Suena } from "./sonidos";

// Cómo suena cada palabra. Viene en un archivo de texto comprimido, sin nada que se ejecute: primero una línea con las tablas chicas
// y después una línea por palabra.
//
// Los datos salen de CMUdict y de dizione (Muhammed Nazeem), ver public/voces/LICENCIAS.txt.

// Las palabras cortas que casi no se acentúan, como "the" o "and". La clase dice cuándo sí.
export type Clase = "u" | "uf" | "ur" | "s" | "ss" | "si" | "pf" | "p";
export interface DeFuncion {
  clase: Clase;
  suena: readonly Suena[];
  // Cómo suena si se acentúa, cuando no es igual.
  fuerte?: readonly Suena[];
}
// Varias palabras que se dicen de una, como "would have". Si tiene más de una parte, siguen separadas.
export interface Junta extends Omit<DeFuncion, "suena"> {
  partes: readonly (readonly Suena[])[];
}
export interface Red {
  letras: string;
  simbolos: readonly string[];
  capas: number;
  oculta: number;
  ancho: number;
  lugares: number;
}
export interface Diccionario {
  buscar(palabra: string): readonly Suena[] | null;
  funciones: ReadonlyMap<string, DeFuncion>;
  juntas: ReadonlyMap<string, Junta>;
  letras: ReadonlyMap<string, readonly Suena[]>;
  red: Red;
}

// Cada sonido se escribe con un solo signo. Adelante lleva el acento, si tiene.
const SONIDOS = [...CONSONANTES, ...VOCALES];
const PRIMERO = 35;
const ACENTOS = ["", "!", '"'];

export const aSignos = (suena: readonly Suena[]) => suena.map(([sonido, acento]) => ACENTOS[acento]! + String.fromCharCode(PRIMERO + SONIDOS.indexOf(sonido))).join("");
export function deSignos(signos: string): Suena[] {
  const suena: Suena[] = [];
  let acento = 0;
  for (const signo of signos) {
    const cual = ACENTOS.indexOf(signo);
    if (cual > 0) {
      acento = cual;
      continue;
    }
    suena.push([SONIDOS[signo.charCodeAt(0) - PRIMERO]!, acento]);
    acento = 0;
  }
  return suena;
}

interface Chicas {
  funciones: [palabra: string, clase: Clase, suena: string, fuerte?: string][];
  juntas: [palabras: string, clase: Clase, partes: string[], fuerte?: string][];
  letras: [letra: string, suena: string][];
  red: Red;
}

export async function abrirDiccionario(archivo: ArrayBuffer): Promise<Diccionario> {
  const texto = await new Response(new Blob([archivo]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  const [primera, ...lineas] = texto.split("\n");
  const { funciones, juntas, letras, red } = JSON.parse(primera!) as Chicas;
  const palabras = new Map<string, string>();
  let anterior = "";
  for (const linea of lineas) {
    // Cuántas letras comparte con la palabra de antes, las que siguen y cómo suena.
    const espacio = linea.indexOf(" ");
    if (espacio < 1) continue;
    anterior = anterior.slice(0, parseInt(linea[0]!, 36)) + linea.slice(1, espacio);
    palabras.set(anterior, linea.slice(espacio + 1));
  }
  const conFuerte = (fuerte?: string) => (fuerte ? { fuerte: deSignos(fuerte) } : {});
  return {
    buscar(palabra) {
      const signos = palabras.get(palabra);
      return signos === undefined ? null : deSignos(signos);
    },
    funciones: new Map(funciones.map(([palabra, clase, suena, fuerte]) => [palabra, { clase, suena: deSignos(suena), ...conFuerte(fuerte) }])),
    juntas: new Map(juntas.map(([clave, clase, partes, fuerte]) => [clave, { clase, partes: partes.map(deSignos), ...conFuerte(fuerte) }])),
    letras: new Map(letras.map(([letra, suena]) => [letra, deSignos(suena)])),
    red,
  };
}
