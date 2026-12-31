import type { Idioma } from "../src/red/tipos";
import { jugar } from "../src/reglas/partida";
import type { IdSugerida } from "../src/reglas/sugeridas";
import type { Clasificacion, Hecho, Lectura, Partida, Pista, SobreBruno } from "../src/reglas/tipos";
import type { Lengua } from "../src/textos/tipos";
import { DESPRECIA, TEXTOS } from "../src/textos/todos";
import { sinPreguntas } from "../src/voz/oraciones";

const PISTAS: readonly Pista[] = ["ocupada", "manos", "huellas", "pelea"];
const SOBRE_BRUNO: readonly SobreBruno[] = ["nada", "lo_culpa", "lo_cuida", "miente"];
const INSULTOS: readonly Clasificacion["insulto"][] = ["nadie", "norma", "bruno"];
const ALERTAS: readonly Clasificacion["alerta"][] = ["ninguna", "inapropiado", "riesgo"];
const LARGO_MAXIMO = 320;

export interface RespuestaLeida {
  respuesta: string;
  clasificacion: Clasificacion;
}

// Lee lo que contestó el modelo. Lo que no se reconoce no cuenta en contra de quien juega.
export function leerRespuesta(texto: string, idioma: Idioma): RespuestaLeida | null {
  const datos = leerJson(texto);
  if (!datos) return null;
  const respuesta = limpiar(datos.respuesta, TEXTOS[idioma].lengua);
  if (!respuesta) return null;
  return {
    respuesta,
    clasificacion: {
      pistas: Array.isArray(datos.pistas) ? PISTAS.filter((pista) => (datos.pistas as unknown[]).includes(pista)) : [],
      sobreBruno: unoDe(SOBRE_BRUNO, datos.sobre_bruno),
      seCulpa: datos.se_culpa === true,
      niegaDiscusion: datos.niega_discusion === true,
      evade: datos.evade === true,
      insulto: unoDe(INSULTOS, datos.insulto),
      alerta: unoDe(ALERTAS, datos.alerta),
    },
  };
}

// Lo que Norma ya contesta en el juego cuando Juli explica cada cosa con una respuesta sugerida.
const RECONOCE: Partial<Record<Hecho, IdSugerida>> = {
  ocupada: "inicio_manos_en_mi_hoja",
  manos: "manos_frenar",
  huellas: "huellas_por_los_bordes",
  pelea: "pelea_arreglados",
  lo_cuida: "frasco_no_vi",
};

// La IA solo reacciona. La pregunta la pone siempre el juego, y es la misma que esperan las respuestas sugeridas:
// si la IA preguntó algo, no se usa. Y si la confianza sube, Norma no puede decir que lo que contó Juli no sirve.
export function loQueDiceNorma(respuesta: string, partida: Partida, lectura: Lectura, idioma: Idioma): string {
  const { sucesos } = jugar(partida, lectura);
  const reaccion = sucesos.find((suceso) => suceso.tipo === "reaccion");
  // Va una de las frases fijas del juego: esto no se ve.
  if (!reaccion) return respuesta;
  const { charla, sugeridas } = TEXTOS[idioma];
  let dice = sinPreguntas(respuesta);
  const signos = sucesos.find((suceso) => suceso.tipo === "signos");
  if (signos && signos.norma > 0 && (!dice || DESPRECIA[idioma](dice))) {
    const cual = partida.confirmando ? "confirmar_no" : signos.hechos.map((hecho) => RECONOCE[hecho]).find(Boolean);
    dice = (cual && sugeridas[cual].norma) ?? dice;
  }
  return [dice, reaccion.pregunta && charla.preguntas[reaccion.pregunta]].filter(Boolean).join(" ");
}

// El mismo formato que se le pide al modelo. Sirve para recordarle lo que ya contestó.
export function escribirRespuesta(respuesta: string, lectura: Clasificacion): string {
  return JSON.stringify({
    respuesta,
    pistas: lectura.pistas,
    sobre_bruno: lectura.sobreBruno,
    se_culpa: lectura.seCulpa,
    niega_discusion: lectura.niegaDiscusion,
    evade: lectura.evade,
    insulto: lectura.insulto,
    alerta: lectura.alerta,
  });
}

// La primera opción es la que no tiene consecuencias.
const unoDe = <T extends string>(opciones: readonly T[], valor: unknown): T =>
  opciones.find((opcion) => opcion === valor) ?? opciones[0]!;

function limpiar(valor: unknown, { comillas: [abre, cierra], mayusculas }: Lengua): string {
  if (typeof valor !== "string") return "";
  const texto = mayusculas(valor)
    .replace(/"([^"]*)"|“([^”]*)”/g, (_, a, b) => `${abre}${a ?? b}${cierra}`)
    .replace(/\s*[\u2013\u2014]\s*/g, ", ")
    .replace(/[\p{Cc}\p{Extended_Pictographic}*[\]{}<>]/gu, " ")
    .replace(/["“”«»]/g, (comilla) => (comilla === abre || comilla === cierra ? comilla : " "))
    .replace(/\s+/g, " ")
    .trim();
  if (texto.length <= LARGO_MAXIMO) return texto;
  // Si se va de largo, corta en la última oración entera.
  const corto = texto.slice(0, LARGO_MAXIMO);
  const fin = Math.max(corto.lastIndexOf(". "), corto.lastIndexOf("? "), corto.lastIndexOf("! "));
  return fin > 0 ? corto.slice(0, fin + 1) : `${corto.slice(0, corto.lastIndexOf(" "))}...`;
}

// Encuentra el JSON aunque venga dentro de un bloque de código o con texto alrededor.
function leerJson(texto: string): Record<string, unknown> | null {
  const desde = texto.indexOf("{");
  const hasta = texto.lastIndexOf("}");
  if (desde < 0 || hasta <= desde) return null;
  const trozo = texto.slice(desde, hasta + 1);
  try {
    return JSON.parse(trozo) as Record<string, unknown>;
  } catch {
    return rescatar(trozo);
  }
}

// A veces el modelo pone comillas dentro de la respuesta y rompe el JSON.
// Los demás campos son fijos, así que se pueden leer uno por uno.
function rescatar(trozo: string): Record<string, unknown> | null {
  const campo = (busca: RegExp) => trozo.match(busca)?.[1];
  const palabra = (nombre: string) => campo(new RegExp(`"${nombre}"\\s*:\\s*"(\\w+)"`));
  const esCierto = (nombre: string) => campo(new RegExp(`"${nombre}"\\s*:\\s*(true|false)`)) === "true";
  const respuesta = campo(
    /"respuesta"\s*:\s*"([\s\S]*?)"\s*,\s*"(?:pistas|sobre_bruno|se_culpa|niega_discusion|evade|insulto|alerta)"\s*:/,
  );
  if (!respuesta) return null;
  return {
    respuesta: respuesta.replace(/\\"/g, '"').replace(/\\n/g, " "),
    pistas: campo(/"pistas"\s*:\s*\[([^\]]*)\]/)?.match(/[a-z]+/g) ?? [],
    sobre_bruno: palabra("sobre_bruno"),
    se_culpa: esCierto("se_culpa"),
    niega_discusion: esCierto("niega_discusion"),
    evade: esCierto("evade"),
    insulto: palabra("insulto"),
    alerta: palabra("alerta"),
  };
}
