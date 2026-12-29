import { clave, instrucciones, normaRemota, oidoRemoto } from "virtual:norma";
import { RUTA_DE_NORMA, RUTA_DE_VOZ } from "../src/red/tipos";
import type { Contador } from "./cupo";
import type { IA } from "./ia";
import { atender } from "./norma";
import type { Oido } from "./oido";
import { json } from "./pedido";
import { atenderVoz } from "./voz";

interface Limite {
  limit(opciones: { key: string }): Promise<{ success: boolean }>;
}

interface Env {
  LIMITE: Limite;
  LIMITE_DE_VOZ: Limite;
}

// La versión publicada todavía no tiene IA: se juega con las respuestas sugeridas y sin micrófono.
// Mientras se desarrolla contesta una simulada, con una demora parecida a la real, o los modelos de verdad si hay una dirección.
let ia: IA | null = null;
let oido: Oido | null = null;
if (import.meta.env.DEV) {
  const [{ iaSimulada }, { oidoSimulado }, { crearOidoRemoto }, { crearIaRemota }] = await Promise.all([
    import("./ia-simulada"),
    import("./oido-simulado"),
    import("./oido-remoto"),
    import("./ia-remota"),
  ]);
  const despues = (demora: number) => new Promise((listo) => setTimeout(listo, demora));
  ia = normaRemota
    ? crearIaRemota(normaRemota)
    : async (turno, gastar) => {
        await despues(1200);
        return iaSimulada(turno, gastar);
      };
  oido = oidoRemoto
    ? crearOidoRemoto(oidoRemoto)
    : async (audio) => {
        await despues(900);
        return oidoSimulado(audio);
      };
}

// Lo usa Cloudflare para crear el contador.
export { Contador } from "./contador";

interface Contexto {
  exports: { Contador: { getByName(nombre: string): Contador } };
}

const permitirCon = (limite: Limite) => async (quien: string) => (await limite.limit({ key: quien })).success;

// Los archivos del juego los sirve Cloudflare. Acá llega solo lo que no es un archivo.
export default {
  fetch(pedido: Request, env: Env, { exports }: Contexto): Response | Promise<Response> {
    const { pathname } = new URL(pedido.url);
    const contador = exports.Contador.getByName("cupo");
    if (pathname === RUTA_DE_NORMA) return atender(pedido, { ia, instrucciones, clave, permitir: permitirCon(env.LIMITE), contador });
    if (pathname === RUTA_DE_VOZ) return atenderVoz(pedido, { oido, clave, permitir: permitirCon(env.LIMITE_DE_VOZ), contador });
    return json({ falla: "pedido" }, 404);
  },
};
