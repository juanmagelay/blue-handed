import { SinCupo } from "./ia";
import { esFaltaDeCupo } from "./ia-cloudflare";

// Mientras se desarrolla, le pide a otro servidor que use el modelo de verdad. Cada pedido gasta cupo.
// Las direcciones están en el archivo .env. Nada de esto llega a la versión publicada.
export async function pedirAlPuente(direccion: string, cuerpo: object, espera: number): Promise<unknown> {
  const respuesta = await fetch(direccion, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(espera),
  });
  const { salida, error } = (await respuesta.json()) as { salida?: unknown; error?: string };
  if (error) throw esFaltaDeCupo(error) ? new SinCupo() : new Error(error);
  return salida;
}
