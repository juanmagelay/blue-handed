import type { Idioma } from "../red/tipos";
import * as en from "./en";
import { desprecia as despreciaEn } from "./en/desprecio";
import * as escuchaEn from "./en/escucha";
import * as es from "./es";
import { desprecia as despreciaEs } from "./es/desprecio";
import * as escuchaEs from "./es/escucha";
import type { Textos } from "./tipos";

// Los dos idiomas juntos, para el servidor. El idioma llega como un dato en cada pedido.
export const TEXTOS: Record<Idioma, Textos> = { es, en };

export interface Escucha {
  idioma: string;
  pista: string;
  quitarInventos(texto: string): string;
}
export const ESCUCHA: Record<Idioma, Escucha> = { es: escuchaEs, en: escuchaEn };

// Si una reacción de Norma le quita valor a lo que contó Juli.
export const DESPRECIA: Record<Idioma, (texto: string) => boolean> = { es: despreciaEs, en: despreciaEn };
