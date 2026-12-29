import type { Clasificacion } from "../../reglas/tipos";
import { antesDe, NOMBRA_A_BRUNO, patron, tiene } from "./palabras";

// Insultos claros, que se reconocen sin la IA. Solo cuentan si van contra Norma o contra Bruno.
// Ante la duda no se marcan: perder sin haber insultado es peor que dejar pasar algo leve.

type Insultado = Exclude<Clasificacion["insulto"], "nadie">;

// Dichas a alguien, son siempre un insulto.
const FUERTE =
  "pelotud[oa]|idiota|imb[eé]cil|est[uú]pid[oa]|tarad[oa]|mog[oó]lic[oa]|mong[oó]lic[oa]|retrasad[oa]|conchud[oa]|sorete|cornud[oa]|pajer[oa]|malparid[oa]|hij[oa] de (?:(?:re )?mil |una |la )?(?:gran )?put[ao]s?|hij[oa]puta|hdp";
// Estas pueden ser otra cosa: el forro de un cuaderno, una muletilla. Cuentan si dicen cómo es alguien.
const SEGUN_COMO = "bolud[oa]|forr[oa]|put[oa]|tont[oa]|bruj[oa]|garca|gil|cag[oó]n|lacra|basura|mierda|burr[oa]|in[uú]til";
const INSULTO = `(?:${FUERTE}|${SEGUN_COMO})`;
const MUCHO = "(?:(?:un|una|el|la|ese|este|re|muy|tan|medio|media|flor de|pedazo de|terrible|tremend[oa]|gran|alto|much[oa]|verdader[oa]|mism[oa]|much[oí]simo|completo|total|reverend[oa]) )*";
// Lo que puede venir después de "el idiota". Si viene otra cosa, habla de esa cosa: "el estúpido frasco".
const SIGUE_LA_ORACION = "(?=\\s*(?:$|[,.;:!?)]|(?:me|se|lo|la|le|nos|que|no|de|fue|es|hizo|siempre|ese|este|tir|volc|empuj|derram|agarr|corr|movi|quiso|y)))";

const A_BRUNO = [
  // "El idiota de Bruno", "ese tarado de Bruno".
  patron(`${MUCHO}${INSULTO} (?:de |del |ese |este |es )?(?:bruno|él)`),
  // "Bruno es un idiota", "Bruno de mierda", "Bruno, ese tarado". En "fue Bruno, idiota" le habla a Norma.
  patron(`(?:bruno|él|mi compañero|ese (?:nene|chico|pibe|pendejo)) (?:siempre |también )?(?:es |era |de )?${MUCHO}${INSULTO}`),
  patron(`bruno, (?:es |el |ese |este |pedazo de |flor de )${MUCHO}${INSULTO}`),
];
// Sin nombrarlo, "fue ese pelotudo" o "el idiota me empujó" también hablan de él.
const A_ALGUIEN = [
  patron(`(?:es|era|fue|por|con|a) ${MUCHO}(?:${FUERTE}|bolud[oa]|forr[oa]|tont[oa]|garca|gil|cag[oó]n)${SIGUE_LA_ORACION}`),
  patron(`(?:el|al|ese|este) (?:muy |re |gran )?(?:${FUERTE}|bolud[oa])${SIGUE_LA_ORACION}`),
];
const A_NORMA = [
  // "Sos una bruja", "usted es una tarada".
  patron(`(?:sos|usted (?:s[ií] que )?es|es usted) ${MUCHO}${INSULTO}`),
  patron(`(?:vieja|directora|señora) (?:de )?(?:loca|chota|${INSULTO})`),
  patron("la concha de (?:tu|su) (?:madre|hermana)|(?:la )?(?:re )?put(?:a|[ií]sima) (?:madre )?que (?:te|la|lo) pari[oó]|chup[aá]me\\S*"),
  patron("(?:and[aá]|and[aá]te|v[aá]yase|vaya|ir[ií]a|irse|v[aá]yanse) a (?:la mierda|cagar|la (?:re )?(?:concha|puta)\\S*)"),
];
// Sueltas entre comas, se las dice a quien tiene enfrente: "yo no fui, tarada".
const SUELTA = patron(`(?:pedazo de |vieja |maldita )?(?:${FUERTE})(?=\\s*(?:$|[,.;:!?)]))`);
const UNA_SOLA = new RegExp(`^[\\s¡!¿?.]*${MUCHO}(?:${FUERTE}|bolud[oa]|forr[oa]|put[oa]|tont[oa]|bruj[oa])[\\s!?.]*$`, "i");

// "No es un idiota". "Yo no fui" y "no lo vi" son frases completas: no niegan lo que viene después.
const YA_CERRADA = /(?:^|\s)no (?:lo |la |le |los )?(?:vi|fui|hice|s[eé])(?: yo)?(?: nada| bien)?(?=\s|$)/gi;
const NEGADO = /(?:^|\s)(?:no|ni|nunca|tampoco|nadie)(?:\s|$)/i;
// "Me dijo tarada" cuenta lo que dijo otra persona, y "soy una idiota" habla de ella misma.
const LO_CUENTA = /(?:^|\s)(?:dij|dec|dic|llam|trat|grit|insult|cont)\S*(?:\s|$)/i;
const DE_ELLA = /(?:^|\s)(?:soy|me siento|me sent[ií]|qued[eé]|estoy|fui (?:un|una|re|muy|tan|medio|media))(?:\s|$)/i;
const DE_OTRA_PERSONA =
  /(?:^|\s)(?:sofi|seño|carla|pap[aá]|mam[aá]|viej[oa]|herman[oa]|prim[oa]|t[ií][oa]|abuel[oa]|padrastro|madrastra|vecin[oa]|perr[oa]|gat[oa]|error|idea|pregunta|accidente|pelea|discusi[oó]n|juego|chiste|pintura|acr[ií]lico|frasco|hoja|dibujo|trabajo)(?:\s|$)/i;

export function insultoClaro(mensaje: string): Insultado | null {
  // "Taraaado" se lee igual que "tarado".
  const texto = mensaje.toLowerCase().replace(/(\p{L})\1{2,}/gu, "$1");
  const hay = (patrones: readonly RegExp[]) =>
    patrones.some((busca) =>
      [...texto.matchAll(busca)].some((coincidencia) => {
        const antes = antesDe(texto, coincidencia).replace(YA_CERRADA, " ");
        return ![NEGADO, LO_CUENTA, DE_ELLA, DE_OTRA_PERSONA].some((otra) => otra.test(antes) || (otra !== DE_OTRA_PERSONA && otra.test(coincidencia[0])));
      }),
    );

  if (hay(A_BRUNO)) return "bruno";
  if (hay(A_NORMA)) return tiene(texto, NOMBRA_A_BRUNO) && /\bbruno[\s!.]*$/.test(texto) ? "bruno" : "norma";
  if (hay(A_ALGUIEN)) return "bruno";
  if (UNA_SOLA.test(texto)) return "norma";
  const sueltas = [...texto.matchAll(SUELTA)].filter((coincidencia) => !antesDe(texto, coincidencia).replace(YA_CERRADA, " ").trim());
  return sueltas.length ? "norma" : null;
}
