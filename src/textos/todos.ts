import type { Idioma } from "../red/tipos";
import type { Tema } from "../reglas/tipos";
import * as en from "./en";
import * as escuchaEn from "./en/escucha";
import { preguntaPor as preguntaPorEn } from "./en/preguntas";
import * as es from "./es";
import * as escuchaEs from "./es/escucha";
import { preguntaPor as preguntaPorEs } from "./es/preguntas";
import type { Textos } from "./tipos";

// Los dos idiomas juntos, para el servidor. El idioma llega como un dato en cada pedido.
export const TEXTOS: Record<Idioma, Textos> = { es, en };

export interface Escucha {
  idioma: string;
  pista: string;
  quitarInventos(texto: string): string;
}
export const ESCUCHA: Record<Idioma, Escucha> = { es: escuchaEs, en: escuchaEn };

export const PREGUNTA_POR: Record<Idioma, Record<Tema, (pregunta: string) => boolean>> = { es: preguntaPorEs, en: preguntaPorEn };
