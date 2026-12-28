import { clave, instrucciones } from "virtual:norma";
import { RUTA_DE_NORMA } from "../src/red/tipos";
import type { IA } from "./ia";
import { atender, json } from "./norma";

interface Env {
  LIMITE: { limit(opciones: { key: string }): Promise<{ success: boolean }> };
}

// La versión publicada todavía no tiene IA: se juega con las respuestas sugeridas.
// Mientras se desarrolla contesta una IA simulada, con una demora parecida a la real.
let ia: IA | null = null;
if (import.meta.env.DEV) {
  const { iaSimulada } = await import("./ia-simulada");
  ia = async (turno) => {
    await new Promise((listo) => setTimeout(listo, 1200));
    return iaSimulada(turno);
  };
}

// Los archivos del juego los sirve Cloudflare. Acá llega solo lo que no es un archivo.
export default {
  fetch(pedido: Request, env: Env): Response | Promise<Response> {
    if (new URL(pedido.url).pathname !== RUTA_DE_NORMA) return json({ falla: "pedido" }, 404);
    return atender(pedido, {
      ia,
      instrucciones,
      clave,
      permitir: async (conexion) => (await env.LIMITE.limit({ key: conexion })).success,
    });
  },
};
