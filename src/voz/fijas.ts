import type { Actitud, Final, IdFinal } from "../reglas/tipos";
import { charla, finales, sugeridas } from "../textos";
import { oraciones } from "./oraciones";
import type { QuienHabla } from "./personajes";

// Todo lo que se dice y ya está escrito, repartido según cuándo hace falta. De acá salen los audios y el test que
// avisa si a una frase le falta el suyo.

export type NombreDePaquete = "pasillo" | "despacho" | "final";

export interface Fija {
  quien: QuienHabla;
  oracion: string;
}

const ACTITUDES: readonly Actitud[] = ["duda", "acusa"];
const FINALES: readonly IdFinal[] = ["A1", "A2", "B1", "B2", "C", "insulto", "no_explica"];

// La última pregunta de Norma se repite sola si después pasó algo más, y a veces es solo una parte de la oración.
const preguntasDe = (texto: string) => texto.match(/¿[^¿?]*\?/g) ?? [];

export function frasesFijas(): Record<NombreDePaquete, Fija[]> {
  const de = (quien: QuienHabla, ...textos: (string | undefined)[]) =>
    textos.flatMap((texto) => oraciones(texto ?? "").map((oracion): Fija => ({ quien, oracion })));
  const deNorma = [
    ...charla.apertura,
    ...Object.values(charla.preguntas),
    ...Object.values(charla.frasesDeNorma),
    charla.noSeEntendio,
    ...Object.values(sugeridas).map(({ norma }) => norma ?? ""),
  ];
  const contados = FINALES.flatMap((id) =>
    ACTITUDES.flatMap((bruno) =>
      [{ testigo: true }, { testigo: false }, { testigo: false, sinExplicar: "no_se" as const }].flatMap((caso) => {
        const final: Final = { id, bruno, ...caso, libretas: { juli: null, bruno: null } };
        return finales.contarFinal(final).parrafos;
      }),
    ),
  );
  return {
    pasillo: sinRepetir(de("bruno", ...ACTITUDES.map((bruno) => charla.pasillo[bruno].dice))),
    despacho: sinRepetir([
      ...de("norma", ...deNorma, ...deNorma.flatMap(preguntasDe)),
      ...de("juli", ...Object.values(sugeridas).map(({ juli }) => juli)),
    ]),
    final: sinRepetir(contados.flatMap(({ de: quien, texto }) => (quien ? de(quien, texto) : []))),
  };
}

const sinRepetir = (frases: readonly Fija[]) =>
  frases.filter((una, i) => frases.findIndex((otra) => otra.quien === una.quien && otra.oracion === una.oracion) === i);
