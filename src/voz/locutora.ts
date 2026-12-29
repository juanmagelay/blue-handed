import { abrir } from "./archivo";
import { decirOracion } from "./decir";
import { crearMotor, type Motor } from "./motor";
import type { Sonido } from "./paquete";

// Arma la voz de Norma en segundo plano, para que la página no se trabe.

export type Encargo = { tipo: "abrir"; archivo: ArrayBuffer } | { tipo: "decir"; oracion: string };
export type Entrega = { tipo: "lista" } | { tipo: "falla" } | { tipo: "dicha"; oracion: string; sonido: Sonido | null };

const entregar = (entrega: Entrega, transfer: Transferable[] = []) => postMessage(entrega, { transfer });
let motor: Motor | null = null;

addEventListener("message", ({ data }: MessageEvent<Encargo>) => {
  if (data.tipo === "abrir") {
    try {
      const { configuracion, tablas } = abrir(data.archivo);
      motor = crearMotor(configuracion, tablas);
      // La primera siempre tarda más. Que no sea la que alguien está esperando.
      decirOracion(motor, "norma", "Decime, Juli.");
      entregar({ tipo: "lista" });
    } catch {
      entregar({ tipo: "falla" });
    }
    return;
  }
  let sonido: Sonido | null = null;
  try {
    if (motor) sonido = decirOracion(motor, "norma", data.oracion);
  } catch {
    // Esa oración se lee con sílabas.
  }
  entregar({ tipo: "dicha", oracion: data.oracion, sonido }, sonido ? [sonido.onda.buffer] : []);
});
