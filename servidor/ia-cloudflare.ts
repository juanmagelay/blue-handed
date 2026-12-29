import { gastoDe } from "./cupo";
import { SinCupo, type IA, type Mensaje } from "./ia";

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

// La conexión con los modelos que da Cloudflare.
export interface Modelos {
  run(modelo: string, entrada: object): Promise<unknown>;
}

// Usa un modelo, y distingue quedarse sin cupo de cualquier otra falla.
export async function usar(modelos: Modelos, modelo: string, entrada: object): Promise<unknown> {
  try {
    return await modelos.run(modelo, entrada);
  } catch (error) {
    throw esFaltaDeCupo(String(error)) ? new SinCupo() : error;
  }
}

// El navegador espera 30 segundos y puede haber dos intentos.
const ESPERA = 13_000;

function conCorte<T>(trabajo: Promise<T>, espera: number): Promise<T> {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const tarde = new Promise<never>((_, falla) => (reloj = setTimeout(() => falla(new Error("Tardó demasiado.")), espera)));
  return Promise.race([trabajo, tarde]).finally(() => clearTimeout(reloj));
}

// La Norma de la versión publicada.
export const crearIa =
  (modelos: Modelos): IA =>
  async ({ mensajes }, gastar) => {
    const salida = await conCorte(usar(modelos, MODELO, armarEntrada(mensajes)), ESPERA);
    gastar(gastoDeTexto(salida));
    return leerSalida(salida);
  };

// Cloudflare avisa con el código 3036 que se terminó el cupo gratis del día.
export const esFaltaDeCupo = (error: string): boolean => /\b3036\b|daily free allocation/i.test(error);
