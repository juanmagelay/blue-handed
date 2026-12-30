import type { Idioma } from "../red/tipos";
import type { Lector } from "../reglas/tipos";
import { lector as en } from "./en/lectura";
import { lector as es } from "./es/lectura";

// Quien juega puede escribir en el otro idioma, y vale lo mismo: cada mensaje se lee con las reglas del idioma en que está escrito.

const LECTORES: Record<Idioma, Lector> = { es, en };

// Palabras muy usadas que existen en un idioma y no en el otro. "No", "me" y "a" están en los dos, así que no dicen nada.
const DE: Record<Idioma, ReadonlySet<string>> = {
  es: new Set(
    ("yo vos él ella el la los las un una lo le les se mi mis tu su fue fui fuimos es está estaba estoy tenía tengo hice hizo dijo dije que qué quien quién como cómo " +
      "por porque para pero con de del al en si sí nada nadie hoja mesa frasco pintura acrílico manos libreta codo sé vi vio sabe usted señora directora seño mentira verdad " +
      "puedo quiero ni muy también ya cuando culpa juro perdón creo capaz bruja vieja idiota tonto tonta").split(" "),
  ),
  en: new Set(
    ("i im it its was wasnt is isnt the my his her he hes she him you your u we they did didnt do dont know dunno idk and or of to in on at with by for from that this what who how why when " +
      "paper jar paint table hands blue class mom dad teacher fault yes yeah sure sorry said told saw see nobody nothing anything think not if but").split(" "),
  ),
};

export function enQueIdioma(mensaje: string, siNoSeSabe: Idioma): Idioma {
  const palabras = mensaje.toLowerCase().replace(/['’‘]/g, "").match(/\p{L}+/gu) ?? [];
  const cuantas = (idioma: Idioma) => palabras.filter((palabra) => DE[idioma].has(palabra)).length;
  const otro = siNoSeSabe === "es" ? "en" : "es";
  return cuantas(otro) > cuantas(siNoSeSabe) ? otro : siNoSeSabe;
}

export function lectorDe(idioma: Idioma): Lector {
  const para = (mensaje: string) => LECTORES[enQueIdioma(mensaje, idioma)];
  // Un daño real se busca siempre en los dos: un chico puede contarlo en el suyo.
  const esRiesgo = (mensaje: string) => es.esRiesgo(mensaje) || en.esRiesgo(mensaje);
  return {
    esRiesgo,
    noExplica: (mensaje, contexto) => para(mensaje).noExplica(mensaje, contexto),
    corregir(clasificacion, mensaje, contexto) {
      const lectura = para(mensaje).corregir(clasificacion, mensaje, contexto);
      return esRiesgo(mensaje) ? { ...lectura, alerta: "riesgo" } : lectura;
    },
  };
}
