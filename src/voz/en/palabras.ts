import type { Diccionario } from "./diccionario";
import { esVocal, type Suena } from "./sonidos";

// Cómo suena una palabra suelta: primero el diccionario, después por su terminación y, si no, la adivina la red.
//
// Las reglas son las de dizione (Muhammed Nazeem), licencia Apache 2.0, ver public/voces/LICENCIAS.txt. Está escrito de nuevo
// en TypeScript, con menos casos: lo que hace falta para lo que dice Norma.

// ---------- De la notación de CMUdict a los sonidos de la voz

const DE_ARPA: Record<string, string> = {
  B: "b", CH: "tʃ", D: "d", DH: "ð", F: "f", G: "ɡ", HH: "h", JH: "dʒ", K: "k", L: "l", M: "m", N: "n", NG: "ŋ", P: "p", R: "ɹ", S: "s", SH: "ʃ", T: "t", TH: "θ",
  V: "v", W: "w", Y: "j", Z: "z", ZH: "ʒ", AA: "ɑː", AE: "æ", AH: "ʌ", AO: "ɔː", AW: "aʊ", AY: "aɪ", EH: "ɛ", ER: "ɜː", EY: "eɪ", IH: "ɪ", IY: "iː", OW: "oʊ", OY: "ɔɪ", UH: "ʊ", UW: "uː",
};
const CON_ERRE: Record<string, string> = { AA: "ɑːɹ", AO: "ɔːɹ", IH: "ɪɹ", IY: "ɪɹ", EH: "ɛɹ", UH: "ʊɹ", UW: "ʊɹ", AY: "aɪɚ" };

export function deArpa(arpa: readonly string[]): Suena[] {
  const base = arpa.map((uno) => uno.replace(/\d/, ""));
  const acentos = arpa.map((uno) => (/\d$/.test(uno) ? Number(uno.at(-1)) : -1));
  const vocal = (i: number) => (acentos[i] ?? -1) >= 0;
  const suena: [string, number][] = [];
  for (let i = 0; i < arpa.length; i++) {
    const cual = base[i]!;
    const acento = Math.max(0, acentos[i]!);
    if (!vocal(i)) suena.push([DE_ARPA[cual]!, 0]);
    else if (cual === "ER") {
      suena.push([acento ? "ɜː" : "ɚ", acento]);
      if (vocal(i + 1)) suena.push(["ɹ", 0]);
    } else if (base[i + 1] === "R" && CON_ERRE[cual]) {
      if (vocal(i + 2)) suena.push([cual === "IY" ? "ɪ" : DE_ARPA[cual]!, acento], ["ɹ", 0]);
      else suena.push([CON_ERRE[cual], acento]);
      i++;
    } else if (!acento && cual === "AH" && base[i + 1] === "L" && i && !(vocal(i + 2) && acentos[i + 2])) {
      suena.push(["əl", 0]);
      i++;
    } else if (!acento && cual === "AH") suena.push(["ə", 0]);
    else if (!acento && cual === "IY") suena.push([i === arpa.length - 1 || base[i + 1] === "Z" ? "i" : "ɪ", 0]);
    else suena.push([DE_ARPA[cual]!, acento]);
  }
  // Entre vocales, la "t" suena como la "r" de "cara": "water", "city".
  for (let k = 1; k < suena.length - 1; k++) {
    const [antes, despues] = [suena[k - 1]![0], suena[k + 1]!];
    if (suena[k]![0] !== "t" || !(esVocal(antes) || antes === "ɹ") || !esVocal(despues[0]) || despues[1]) continue;
    if (!(["ə", "ɚ"].includes(despues[0]) && suena[k + 2]?.[0] === "n")) suena[k]![0] = "ɾ";
  }
  return suena;
}

// ---------- Terminaciones

// Lo que queda de una vocal con "r" pegada cuando la "r" pasa a la sílaba que sigue.
export const SIN_ERRE: Record<string, string> = { "ɑːɹ": "ɑː", "ɔːɹ": "ɔː", "oːɹ": "oː", "ɪɹ": "ɪ", "ɛɹ": "ɛ", "ʊɹ": "ʊ" };
export const TERMINA_EN_ERRE = new Set(["ɚ", "ɜː", "aɪɚ"]);
const SILBAN = new Set("s z ʃ ʒ tʃ dʒ".split(" "));
const SORDAS = new Set("p t k f θ ʔ".split(" "));
const sin = (...sonidos: string[]): Suena[] => sonidos.map((sonido) => [sonido, 0]);

function unir(raiz: readonly Suena[], sigue: readonly Suena[]): Suena[] {
  const junta = [...raiz];
  const [ultimo, acento] = junta.at(-1)!;
  const [primero, suAcento] = sigue[0]!;
  const anterior = junta.at(-2)?.[0];
  if (esVocal(primero)) {
    if (SIN_ERRE[ultimo]) junta.splice(-1, 1, [SIN_ERRE[ultimo], acento], ["ɹ", 0]);
    else if (TERMINA_EN_ERRE.has(ultimo)) junta.push(["ɹ", 0]);
    else if (ultimo === "t" && (esVocal(anterior) || anterior === "ɹ") && !suAcento && !(primero === "ə" && sigue[1]?.[0] === "n")) junta[junta.length - 1] = ["ɾ", 0];
    else if (ultimo === "i") junta[junta.length - 1] = [primero === "ɪ" ? "i" : "ɪ", acento];
  } else if (ultimo === "i" && "nlfm".includes(primero)) junta[junta.length - 1] = ["ɪ", acento];
  return [...junta, ...sigue];
}

function enPlural(raiz: readonly Suena[]): Suena[] {
  const ultimo = raiz.at(-1)![0];
  return unir(raiz, SILBAN.has(ultimo) ? sin("ᵻ", "z") : SORDAS.has(ultimo) ? sin("s") : sin("z"));
}
function enPasado(raiz: readonly Suena[]): Suena[] {
  const ultimo = raiz.at(-1)![0];
  if (["t", "d", "ɾ"].includes(ultimo)) return unir(raiz, sin("ᵻ", "d"));
  return unir(raiz, SORDAS.has(ultimo) || ["s", "ʃ", "tʃ"].includes(ultimo) ? sin("t") : sin("d"));
}

const FINALES: readonly [letras: string, suena: Suena[]][] = [
  ["ness", sin("n", "ə", "s")],
  ["less", sin("l", "ə", "s")],
  ["ment", sin("m", "ə", "n", "t")],
  ["ful", sin("f", "əl")],
  ["ish", sin("ɪ", "ʃ")],
  ["able", sin("ə", "b", "əl")],
  ["er", sin("ɚ")],
  ["est", sin("ɪ", "s", "t")],
  ["y", sin("i")],
];

// De qué palabra puede venir algo que perdió letras: "spilling" de "spill", "saving" de "save".
function raicesDe(corta: string): string[] {
  const raices = [corta];
  if (/([^aeiou])\1$/.test(corta)) raices.push(corta.slice(0, -1));
  if (/[^aeiou]$|u$/.test(corta)) raices.splice(/(^|[^aeiou])[aeiou]([bcdfgklmnprstvz]|th)$/.test(corta) ? 0 : raices.length, 0, `${corta}e`);
  if (/..i$/.test(corta)) raices.push(`${corta.slice(0, -1)}y`);
  return raices;
}

export interface Palabras {
  (palabra: string): readonly Suena[];
}

export function crearPalabras(diccionario: Pick<Diccionario, "buscar" | "letras">, adivinar: (palabra: string) => string[]): Palabras {
  const { buscar, letras } = diccionario;
  const listas = new Map<string, readonly Suena[]>();
  const deletrear = (palabra: string): Suena[] =>
    [...palabra].flatMap((letra, i) => (letras.get(letra) ?? []).map(([sonido, acento]): Suena => [sonido, acento && i < palabra.length - 1 ? 2 : acento]));

  return (palabra) => {
    const lista = listas.get(palabra);
    if (lista) return lista;
    let suena = buscar(palabra) ?? derivar(palabra, buscar);
    if (!suena) {
      const adivinada = adivinar(palabra.replace(/'s$/, ""));
      suena = adivinada.some((uno) => /\d/.test(uno)) ? resaltar(deArpa(adivinada)) : deletrear(palabra);
      if (palabra.endsWith("'s") && suena.length) suena = enPlural(suena);
    }
    listas.set(palabra, suena);
    return suena;
  };
}

export function derivar(palabra: string, buscar: (palabra: string) => readonly Suena[] | null, hondo = 0): readonly Suena[] | null {
  const una = (raices: readonly string[], hacer: (raiz: readonly Suena[]) => readonly Suena[]) => {
    for (const raiz of raices) {
      if (raiz.length < 2) continue;
      const suena = buscar(raiz) ?? (hondo < 2 ? derivar(raiz, buscar, hondo + 1) : null);
      if (suena) return hacer(suena);
    }
    return null;
  };
  const sin1 = palabra.slice(0, -1);
  const sin2 = palabra.slice(0, -2);
  const sin3 = palabra.slice(0, -3);
  if (palabra.endsWith("'s")) return una([sin2], enPlural);
  if (palabra.endsWith("s'")) return una([sin1], (raiz) => raiz);
  const casos: [RegExp, () => readonly Suena[] | null][] = [
    [/.{2,}ies$/, () => una([`${sin3}y`], enPlural)],
    [/.+[sxzh]es$/, () => una([sin2], enPlural)],
    [/..+[^sui]s$/, () => una([sin1], enPlural)],
    [/.{2,}ied$/, () => una([`${sin3}y`], enPasado)],
    [/..ed$/, () => una(raicesDe(sin2), enPasado)],
    [/..ing$/, () => una(raicesDe(sin3), (raiz) => unir(raiz, sin("ɪ", "ŋ")))],
    [/..ily$/, () => una([`${sin3}y`], (raiz) => unir(raiz, sin("l", "i")))],
    [/..ly$/, () => una([sin2], (raiz) => unir(raiz, ["l", "əl"].includes(raiz.at(-1)![0]) ? sin("i") : sin("l", "i")))],
  ];
  for (const [forma, hacer] of casos) {
    const suena = forma.test(palabra) ? hacer() : null;
    if (suena) return suena;
  }
  for (const [final, sigue] of FINALES) {
    if (!palabra.endsWith(final) || palabra.length - final.length < 3) continue;
    const corta = palabra.slice(0, -final.length);
    const suena = una(esVocal(sigue[0]![0]) ? raicesDe(corta) : [corta], (raiz) => unir(raiz, sigue));
    if (suena) return suena;
  }
  return hondo ? null : enDos(palabra, buscar);
}

// Dos palabras pegadas, como "paintbrush". Se busca el corte desde el medio, y la segunda lleva un acento más suave.
function enDos(palabra: string, buscar: (palabra: string) => readonly Suena[] | null): Suena[] | null {
  const medio = Math.ceil(palabra.length / 2);
  for (let k = 0; k < 6; k++) {
    const corte = medio + (k % 2 ? -1 : 1) * Math.ceil(k / 2);
    if (corte < 4 || palabra.length - corte < 4) continue;
    const [una, otra] = [buscar(palabra.slice(0, corte)), buscar(palabra.slice(corte))];
    if (una && otra) return unir(una, otra.map(([sonido, acento]): Suena => [sonido, acento === 1 ? 2 : acento]));
  }
  return null;
}

// Que lleve un acento principal, si no tiene.
export function resaltar(suena: readonly Suena[]): readonly Suena[] {
  const acentos = suena.map(([, acento]) => acento);
  if (acentos.includes(1)) return suena;
  const cual = acentos.includes(2) ? acentos.lastIndexOf(2) : suena.findIndex(([sonido]) => esVocal(sonido));
  return suena.map(([sonido, acento], i): Suena => [sonido, i === cual ? 1 : acento]);
}
