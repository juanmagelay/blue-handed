import { SinCupo } from "./ia";
import { esFaltaDeCupo } from "./ia-cloudflare";
import type { Oido } from "./oido";

// Mientras se desarrolla, le pide a otro servidor que pase la voz a texto con el modelo de verdad. Cada pedido gasta cupo.
// OIDO_DE_PRUEBA, en el archivo .env, dice cuál es. No llega a la versión publicada.
export const crearOidoRemoto =
  (direccion: string): Oido =>
  async (audio) => {
    const respuesta = await fetch(direccion, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ audio }),
      signal: AbortSignal.timeout(15_000),
    });
    const { salida, error } = (await respuesta.json()) as { salida?: unknown; error?: string };
    if (error) throw esFaltaDeCupo(error) ? new SinCupo() : new Error(error);
    return salida;
  };
