import { clave, instrucciones, normaRemota, oidoRemoto } from "virtual:norma";
import type { Contador } from "./cupo";
import type { IA } from "./ia";
import { crearIa, type Modelos } from "./ia-cloudflare";
import type { Oido } from "./oido";
import { crearOido } from "./oido-cloudflare";
import { esDeAcaMismo, esDeLaPagina } from "./origen";
import { responder } from "./rutas";

interface Limite {
  limit(opciones: { key: string }): Promise<{ success: boolean }>;
}

interface Env {
  AI: Modelos;
  LIMITE: Limite;
  LIMITE_DE_VOZ: Limite;
}

// Publicado, contestan los modelos de Cloudflare.
// Mientras se desarrolla contesta una IA simulada, con una demora parecida a la real, o los modelos de verdad si hay una dirección.
let deDesarrollo: { ia: IA; oido: Oido } | null = null;
if (import.meta.env.DEV) {
  const [{ iaSimulada }, { oidoSimulado }, { crearOidoRemoto }, { crearIaRemota }] = await Promise.all([
    import("./ia-simulada"),
    import("./oido-simulado"),
    import("./oido-remoto"),
    import("./ia-remota"),
  ]);
  const despues = (demora: number) => new Promise((listo) => setTimeout(listo, demora));
  deDesarrollo = {
    ia: normaRemota
      ? crearIaRemota(normaRemota)
      : async (turno, gastar) => {
          await despues(1200);
          return iaSimulada(turno, gastar);
        },
    oido: oidoRemoto
      ? crearOidoRemoto(oidoRemoto)
      : async (audio, idioma) => {
          await despues(900);
          return oidoSimulado(audio, idioma);
        },
  };
}

// Lo usa Cloudflare para crear el contador.
export { Contador } from "./contador";

interface Contexto {
  exports: { Contador: { getByName(nombre: string): Contador } };
  waitUntil(trabajo: Promise<unknown>): void;
}

const permitirCon = (limite: Limite) => async (quien: string) => (await limite.limit({ key: quien })).success;

// Solo contesta los pedidos del juego. La página está en otro lado.
export default {
  fetch(pedido: Request, env: Env, contexto: Contexto): Promise<Response> {
    const contador = contexto.exports.Contador.getByName("cupo");
    const { ia, oido } = deDesarrollo ?? { ia: crearIa(env.AI), oido: crearOido(env.AI) };
    const respuesta = responder(pedido, {
      esDelJuego: import.meta.env.DEV ? esDeAcaMismo : esDeLaPagina,
      norma: { ia, instrucciones, clave, permitir: permitirCon(env.LIMITE), contador },
      voz: { oido, clave, permitir: permitirCon(env.LIMITE_DE_VOZ), contador },
    });
    // Si alguien corta antes de que le contesten, Cloudflare cancela el pedido y no se anotaría lo que gastó.
    // Así termina igual, y nadie gasta sin que se cuente.
    contexto.waitUntil(respuesta);
    return respuesta;
  },
};
