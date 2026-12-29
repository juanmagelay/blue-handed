import { gastoDe } from "./cupo";
import type { Mensaje } from "./ia";

// Cómo se le habla a Gemma en Cloudflare Workers AI, y cómo se lee lo que devuelve.

export const MODELO = "@cf/google/gemma-4-26b-a4b-it";

export const armarEntrada = (messages: Mensaje[]) => ({
  messages,
  max_completion_tokens: 300,
  // Sin esto razona antes de contestar: tarda mucho más y gasta más cupo.
  chat_template_kwargs: { enable_thinking: false },
});

// Neurons por millón de tokens, según la página de precios de Workers AI.
const NEURONS_ENTRADA = 9091;
const NEURONS_SALIDA = 27273;

interface Salida {
  response?: unknown;
  choices?: { message?: { content?: unknown } }[];
}

// Según el modelo, el texto viene en "response" o en "choices", y a veces ya convertido en datos.
export function leerSalida(salida: unknown): string {
  const { response, choices } = (salida ?? {}) as Salida;
  const texto = response ?? choices?.[0]?.message?.content ?? "";
  return typeof texto === "string" ? texto : JSON.stringify(texto);
}

// Lo que gastó una respuesta. Si no lo dice en neurons, se calcula con los tokens. Si tampoco están, no se sabe.
export function gastoDeTexto(salida: unknown): number | null {
  const { usage } = (salida ?? {}) as { usage?: { prompt_tokens?: unknown; completion_tokens?: unknown } };
  const [entrada, sale] = [usage?.prompt_tokens, usage?.completion_tokens].map((cuantos) => (Number.isFinite(cuantos) ? Math.max(0, cuantos as number) : null));
  return gastoDe(salida) ?? (entrada == null || sale == null ? null : (entrada * NEURONS_ENTRADA + sale * NEURONS_SALIDA) / 1e6);
}

// Cloudflare avisa con el código 3036 que se terminó el cupo gratis del día.
export const esFaltaDeCupo = (error: string): boolean => /\b3036\b|daily free allocation/i.test(error);
