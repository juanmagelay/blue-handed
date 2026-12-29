import { EN_TODOS, SERVIDOR } from "./servidor";
import { RUTA_DE_NORMA, type FallaDeNorma, type PedidoANorma, type RespuestaDeNorma } from "./tipos";

const ESPERA_MAXIMA = 30_000;

// Le pregunta a Norma. Nunca lanza un error: si algo sale mal, dice qué.
export async function hablarConNorma(pedido: PedidoANorma): Promise<RespuestaDeNorma | { falla: FallaDeNorma }> {
  if (SERVIDOR === null) return { falla: "sin_ia" };
  try {
    const respuesta = await fetch(SERVIDOR + RUTA_DE_NORMA, {
      ...EN_TODOS,
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(pedido),
      signal: AbortSignal.timeout(ESPERA_MAXIMA),
    });
    const datos = (await respuesta.json()) as RespuestaDeNorma | { falla: FallaDeNorma };
    return "falla" in datos || "sello" in datos ? datos : { falla: "falla" };
  } catch {
    return { falla: "falla" };
  }
}
