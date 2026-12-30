import { prepararHabla, type Decir } from "./decir";
import type { Habla } from "./habla";
import type { Sonido } from "./paquete";

// Arma la voz de Norma en segundo plano, para que la página no se trabe. Cada idioma tiene la suya.

export type Encargo = { tipo: "abrir"; archivos: ArrayBuffer[] } | { tipo: "decir"; oracion: string };
export type Entrega = { tipo: "lista" } | { tipo: "falla" } | { tipo: "dicha"; oracion: string; sonido: Sonido | null };

const entregar = (entrega: Entrega, transfer: Transferable[] = []) => postMessage(entrega, { transfer });

export function atender(habla: Habla): void {
  let decir: Decir | null = null;
  addEventListener("message", async ({ data }: MessageEvent<Encargo>) => {
    if (data.tipo === "abrir") {
      try {
        decir = await prepararHabla(habla, data.archivos);
        // Que la primera, que tarda más, no sea la que alguien está esperando.
        decir("norma", habla.primera);
        entregar({ tipo: "lista" });
      } catch {
        entregar({ tipo: "falla" });
      }
      return;
    }
    let sonido: Sonido | null = null;
    try {
      sonido = decir?.("norma", data.oracion) ?? null;
    } catch {
      // Esa oración se lee con sílabas.
    }
    entregar({ tipo: "dicha", oracion: data.oracion, sonido }, sonido ? [sonido.onda.buffer] : []);
  });
}
