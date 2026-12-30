import type { Fonemas } from "../habla";
import type { Clase, Diccionario } from "./diccionario";
import { resaltar, SIN_ERRE, TERMINA_EN_ERRE, type Palabras } from "./palabras";
import { esSonido, esVocal, SIMBOLOS, type Suena } from "./sonidos";

// De una oración en inglés a sonidos: qué palabras pierden el acento y cómo se pega una con la que sigue.
//
// Las reglas son las de dizione (Muhammed Nazeem), licencia Apache 2.0, ver public/voces/LICENCIAS.txt. Está escrito de nuevo
// en TypeScript, con menos casos.

interface Pieza {
  palabra: string;
  // "c" es una palabra común, que siempre se acentúa.
  clase: Clase | "c";
  suena: readonly Suena[];
  fuerte?: readonly Suena[];
  // Si viene después de un guion, sin espacio.
  pegada: boolean;
}

const NUMERO_DE = new Map(SIMBOLOS.map((simbolo, i) => [simbolo, i]));

export function crearFonemas({ buscar, funciones, juntas }: Diccionario, decirPalabra: Palabras): (texto: string) => Fonemas {
  const enPiezas = (sueltas: readonly { palabra: string; pegada: boolean }[]): Pieza[] => {
    const piezas: Pieza[] = [];
    for (let i = 0; i < sueltas.length; ) {
      const { palabra, pegada } = sueltas[i]!;
      const cuantas = [4, 3, 2].find((n) => {
        const grupo = sueltas.slice(i, i + n);
        return grupo.length === n && juntas.has(grupo.map((una) => una.palabra).join(" ")) && !grupo.slice(1).some((una) => una.pegada);
      });
      if (cuantas) {
        const grupo = sueltas.slice(i, i + cuantas).map((una) => una.palabra);
        const { partes, clase, fuerte } = juntas.get(grupo.join(" "))!;
        if (partes.length === 1) piezas.push({ palabra: grupo.join(" "), clase, suena: partes[0]!, fuerte, pegada });
        else partes.forEach((suena, k) => piezas.push({ palabra: grupo[k]!, clase, suena, pegada: pegada && !k }));
        i += cuantas;
        continue;
      }
      const deFuncion = funciones.get(palabra);
      piezas.push(deFuncion ? { palabra, pegada, ...deFuncion } : { palabra, clase: "c", suena: decirPalabra(palabra), pegada });
      i++;
    }
    return piezas;
  };

  return (texto) => {
    const simbolos = ["<bos>"];
    const acentos = [0];
    const poner = (simbolo: string, acento = 0) => {
      simbolos.push(simbolo);
      acentos.push(acento);
    };
    let sueltas: { palabra: string; pegada: boolean }[] = [];
    // Hasta cada signo se dice de corrido.
    const cerrar = () => {
      const piezas = enlazar(acentuar(enPiezas(sueltas)));
      piezas.forEach(({ suena, pegada }, i) => {
        if (!suena.length) return;
        if (!(pegada && i) && (esSonido(simbolos.at(-1)) || simbolos.at(-1) === "<unk>")) poner("<sp>");
        for (const [sonido, acento] of suena) poner(sonido, acento);
      });
      sueltas = [];
    };
    let pegada = false;
    for (const [pieza] of limpiar(texto).matchAll(/[a-z]+(?:'[a-z]+)*'?|[,.;:?!…]|-/g)) {
      if (pieza === "-") {
        pegada = true;
        continue;
      }
      if (/^[,.;:?!…]$/.test(pieza)) {
        cerrar();
        if (simbolos.at(-1) !== pieza) poner(pieza);
      } else {
        const estaAsi = !pieza.endsWith("'") || buscar(pieza) || funciones.has(pieza);
        sueltas.push({ palabra: estaAsi ? pieza : pieza.slice(0, -1), pegada });
      }
      pegada = false;
    }
    cerrar();
    poner("<eos>");
    return { ids: simbolos.map((simbolo) => NUMERO_DE.get(simbolo)!), acentos };
  };
}

// De atrás para adelante: una palabra corta se acentúa si después no viene otra acentuada.
function acentuar(piezas: Pieza[]): Pieza[] {
  let sigueUna = false;
  const listas = piezas.toReversed().map((pieza, i): Pieza => {
    const { clase, suena, fuerte } = pieza;
    const alta = () => fuerte ?? resaltar(suena);
    const baja = () => suena.map(([sonido]): Suena => [sonido, 0]);
    const ultima = i === 0;
    const primera = i === piezas.length - 1;
    const como: Partial<Record<Pieza["clase"], () => readonly Suena[]>> = {
      u: baja,
      uf: () => (ultima ? alta() : baja()),
      ur: () => (sigueUna ? baja() : alta()),
      s: () => (sigueUna ? suena : alta()),
      si: () => (!sigueUna ? alta() : primera ? suena : baja()),
      pf: () => (ultima ? alta() : suena),
    };
    const queda = como[clase]?.() ?? suena;
    sigueUna ||= queda.some(([, acento]) => acento === 1);
    return { ...pieza, suena: queda };
  }).toReversed();
  // Si no quedó ninguna, va en la última.
  if (listas.some(({ suena }) => suena.some(([, acento]) => acento))) return listas;
  const cual = listas.findLastIndex(({ suena }) => suena.some(([sonido]) => esVocal(sonido)));
  return listas.map((pieza, i) => (i === cual ? { ...pieza, suena: resaltar(pieza.suena) } : pieza));
}

// Una palabra que termina en vocal o en "r" cambia si la que sigue empieza con vocal: "the end", "for it".
const enlazar = (piezas: readonly Pieza[]): Pieza[] =>
  piezas.map((pieza, i) => {
    const sigue = piezas[i + 1];
    if (!pieza.suena.length || !sigue?.suena.length || !esVocal(sigue.suena[0]![0])) return pieza;
    const [ultimo, acento] = pieza.suena.at(-1)!;
    const palabra = pieza.palabra.split(" ").at(-1);
    const con = (...finales: Suena[]): Pieza => ({ ...pieza, suena: [...pieza.suena.slice(0, -1), ...finales] });
    if (palabra === "the" && ultimo === "ə") return con(["ɪ", acento]);
    if (palabra === "to" && ultimo === "ə") return con(["ʊ", acento]);
    if (["and", "or", "if"].includes(sigue.palabra.split(" ")[0]!)) return pieza;
    if (SIN_ERRE[ultimo]) return con([SIN_ERRE[ultimo], acento], ["ɹ", 0]);
    if (TERMINA_EN_ERRE.has(ultimo)) return con([ultimo, acento], ["ɹ", 0]);
    if (ultimo === "t" && ["it", "at"].includes(pieza.palabra) && esVocal(pieza.suena.at(-2)?.[0])) return con(["ɾ", 0]);
    return pieza;
  });

const ABREVIADAS: Record<string, string> = { "mr.": "mister", "mrs.": "missus", "ms.": "miz", "dr.": "doctor" };
const limpiar = (texto: string) =>
  texto
    .normalize("NFC")
    .replace(/[‘’]/g, "'")
    .replace(/[“”«»]/g, "")
    .toLowerCase()
    .replace(/\b(?:mr|mrs|ms|dr)\./g, (corta) => ABREVIADAS[corta]!)
    .replace(/\bok\b/g, "okay")
    .replace(/\d{1,6}/g, (cifras) => ` ${numero(Number(cifras))} `)
    .replace(/\.{3}/g, "…")
    .replace(/[()\u2013\u2014]/g, ",")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC");

const HASTA_DIECINUEVE = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const DECENAS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
function numero(n: number): string {
  if (n < 20) return HASTA_DIECINUEVE[n]!;
  if (n < 100) return DECENAS[Math.floor(n / 10) - 2]! + (n % 10 ? ` ${HASTA_DIECINUEVE[n % 10]}` : "");
  if (n < 1000) return `${HASTA_DIECINUEVE[Math.floor(n / 100)]} hundred${n % 100 ? ` ${numero(n % 100)}` : ""}`;
  return `${numero(Math.floor(n / 1000))} thousand${n % 1000 ? ` ${numero(n % 1000)}` : ""}`;
}
