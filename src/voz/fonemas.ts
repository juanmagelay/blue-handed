// De texto a sonidos, con la pronunciación rioplatense: "ll" e "y" suenan "sh", y la "c" y la "z" suenan "s".
//
// Adaptado de alpa-es (Francisco Carlos Erra), licencia Apache 2.0, ver public/voces/LICENCIAS.txt. Cambios: pasado a TypeScript,
// y los números hasta 9999 se leen con palabras.

export const SIMBOLOS = [
  ..."<pad> <bos> <eos> <sp> <unk> , ? ! .".split(" "),
  ..."aeiou",
  ..."pbtdkgfsxSCmnNlrRjw",
] as const;
const VOCALES = "aeiou";
const NUMERO_DE = new Map(SIMBOLOS.map((simbolo, i) => [simbolo as string, i]));

// Grupos de sonidos: el motor cuida a cada uno de una manera.
export type Grupo = "pausa" | "abierto" | "golpe" | "siseo" | "aire";
export const GRUPOS: readonly Grupo[] = SIMBOLOS.map((simbolo) =>
  simbolo.length > 1 || ",?!.".includes(simbolo)
    ? "pausa"
    : "aeioumnNlrRjw".includes(simbolo)
      ? "abierto"
      : "pbtdkg".includes(simbolo)
        ? "golpe"
        : simbolo === "x"
          ? "aire"
          : "siseo",
);
export const ES_VOCAL: readonly boolean[] = SIMBOLOS.map((simbolo) => simbolo.length === 1 && VOCALES.includes(simbolo));
// Lo que se saltea si no hace falta: los bordes, los espacios y los signos.
export const ES_PAUSA: readonly boolean[] = SIMBOLOS.map((simbolo, i) => GRUPOS[i] === "pausa" && simbolo !== "<unk>");

export interface Fonemas {
  // Qué sonido es, y si lleva el acento: 0 no es vocal, 1 sin acento, 2 acentuada.
  ids: number[];
  acentos: number[];
}

const CON_TILDE: Record<string, string> = { á: "a", é: "e", í: "i", ó: "o", ú: "u" };
const SIN_ACENTO = new Set(
  ("a al de del el la las lo los un una unos unas y e o u ni que en con por sin se me te le les nos os mi mis tu tus su sus si como cuando donde mas pero para").split(" "),
);
const SIGNOS: Record<string, string> = { ",": ",", ";": ",", ":": ",", "…": ",", "\u2013": ",", "\u2014": ",", "(": ",", ")": ",", ".": ".", "?": "?", "!": "!" };

export function fonemas(texto: string): Fonemas {
  const simbolos = ["<bos>"];
  const acentos = [0];
  const limpio = conPalabras(texto.normalize("NFC").toLowerCase()).replace(/[¿¡'"`´‘’“”«»-]/g, "");
  for (const pieza of limpio.split(/\s+|([,;:…\u2013\u2014().?!])/)) {
    if (!pieza) continue;
    const signo = SIGNOS[pieza];
    if (signo) {
      if (simbolos.at(-1) === signo) continue;
      simbolos.push(signo);
      acentos.push(0);
      continue;
    }
    const letras = pieza.replace(/[^a-zñáéíóúü]/g, "");
    const palabra = letras ? decirPalabra(letras) : { sonidos: ["<unk>"], acentos: [0] };
    if (!palabra.sonidos.length) continue;
    const anterior = simbolos.at(-1)!;
    if (anterior.length === 1 ? !SIGNOS[anterior] : anterior === "<unk>") {
      simbolos.push("<sp>");
      acentos.push(0);
    }
    simbolos.push(...palabra.sonidos);
    acentos.push(...palabra.acentos);
  }
  return { ids: [...simbolos, "<eos>"].map((simbolo) => NUMERO_DE.get(simbolo)!), acentos: [...acentos, 0] };
}

interface Sonido {
  es: string;
  tilde: boolean;
}

function decirPalabra(palabra: string): { sonidos: string[]; acentos: number[] } {
  const crudos = letraPorLetra(palabra);
  const sonidos = crudos.map(({ es }) => es);
  const esVocal = (k: number) => k >= 0 && k < sonidos.length && VOCALES.includes(sonidos[k]!);
  // Una "i" o una "u" sin tilde al lado de otra vocal van en la misma sílaba.
  const vocales = sonidos.flatMap((_, k) => (esVocal(k) ? [k] : []));
  for (const k of vocales) {
    const es = sonidos[k]!;
    if (!"iu".includes(es) || crudos[k]!.tilde) continue;
    const sigue = sonidos[k + 1];
    const conLaQueSigue =
      esVocal(k + 1) && ("aeo".includes(sigue!) || crudos[k + 1]!.tilde || ("iu".includes(sigue!) && sigue !== es));
    if (conLaQueSigue || (esVocal(k - 1) && "aeo".includes(sonidos[k - 1]!))) sonidos[k] = es === "i" ? "j" : "w";
  }
  const silabas = sonidos.flatMap((_, k) => (esVocal(k) ? [k] : []));
  let fuerte = silabas.find((k) => crudos[k]!.tilde);
  if (fuerte === undefined && silabas.length && !(silabas.length === 1 && SIN_ACENTO.has(palabra))) {
    const grave = "aeiouns".includes(palabra.at(-1)!);
    fuerte = grave && silabas.length > 1 ? silabas.at(-2) : silabas.at(-1);
  }
  return { sonidos, acentos: sonidos.map((_, k) => (esVocal(k) ? (k === fuerte ? 2 : 1) : 0)) };
}

function letraPorLetra(palabra: string): Sonido[] {
  const salen: Sonido[] = [];
  const poner = (es: string, tilde = false) => salen.push({ es, tilde });
  for (let i = 0; i < palabra.length; i++) {
    const letra = palabra[i]!;
    const sigue = palabra[i + 1] ?? "";
    const suave = sigue !== "" && "eéií".includes(sigue);
    if (VOCALES.includes(letra)) poner(letra);
    else if (CON_TILDE[letra]) poner(CON_TILDE[letra], true);
    else if (letra === "ü") poner("w");
    else if (letra === "c" && sigue === "h") {
      poner("C");
      i++;
    } else if (letra === "c") poner(suave ? "s" : "k");
    else if (letra === "q") {
      poner("k");
      if (sigue === "u") i++;
    } else if (letra === "g" && sigue === "u" && /[eéií]/.test(palabra[i + 2] ?? "")) {
      poner("g");
      i++;
    } else if (letra === "g") poner(suave ? "x" : "g");
    else if (letra === "l" && sigue === "l") {
      poner("S");
      i++;
    } else if (letra === "r" && sigue === "r") {
      poner("R");
      i++;
    } else if (letra === "r") poner(i === 0 || "nls".includes(palabra[i - 1]!) ? "R" : "r");
    else if (letra === "y") poner(i === palabra.length - 1 ? "i" : "S");
    else if (letra === "x") {
      poner("k");
      poner("s");
    } else if (letra !== "h") poner({ j: "x", v: "b", z: "s", ñ: "N" }[letra] ?? letra);
  }
  return salen;
}

// ---------- Números

const HASTA_VEINTINUEVE = (
  "cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve " +
  "veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve"
).split(" ");
const DECENAS = "treinta cuarenta cincuenta sesenta setenta ochenta noventa".split(" ");
const CIENTOS = "ciento doscientos trescientos cuatrocientos quinientos seiscientos setecientos ochocientos novecientos".split(" ");

function numero(n: number): string {
  if (n < 30) return HASTA_VEINTINUEVE[n]!;
  if (n < 100) return DECENAS[Math.floor(n / 10) - 3]! + (n % 10 ? ` y ${numero(n % 10)}` : "");
  if (n === 100) return "cien";
  if (n < 1000) return CIENTOS[Math.floor(n / 100) - 1]! + (n % 100 ? ` ${numero(n % 100)}` : "");
  const miles = Math.floor(n / 1000);
  return (miles > 1 ? `${numero(miles)} ` : "") + "mil" + (n % 1000 ? ` ${numero(n % 1000)}` : "");
}

const conPalabras = (texto: string) => texto.replace(/\d+/g, (cifras) => (cifras.length < 5 ? ` ${numero(Number(cifras))} ` : " "));
