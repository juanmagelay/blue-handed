import type { Voces } from "../voz/habla";
import type { Encargo, Entrega } from "../voz/locutora";
import type { Sonido } from "../voz/paquete";
import { sePuedeOir } from "./audio";

// La voz para lo que Norma inventa en el momento. Pesa, así que se baja última y nadie la espera.
// Después trabaja acá mismo, en segundo plano: lo que contesta Norma no sale del navegador para convertirse en voz.

let voces: Pick<Voces, "archivos" | "locutora">;
export const conLocutora = (nuevas: typeof voces) => void (voces = nuevas);

let taller: Worker | null = null;
let bajando = false;
// Si el navegador no puede con ella, no se baja de nuevo.
let sirve = true;
const dichas = new Map<string, Sonido | "en camino" | null>();

// Con el parlante apagado no se baja: no se oiría.
export async function bajarLaVoz(): Promise<void> {
  if (taller || bajando || !sirve || !sePuedeOir()) return;
  bajando = true;
  try {
    taller = await abrir();
  } catch {
    // Se vuelve a pedir la próxima vez que haga falta.
  }
  bajando = false;
}

async function abrir(): Promise<Worker> {
  const archivos = await Promise.all(
    voces.archivos.map(async (direccion) => {
      const respuesta = await fetch(direccion);
      if (!respuesta.ok) throw new Error(String(respuesta.status));
      return respuesta.arrayBuffer();
    }),
  );
  const nuevo = voces.locutora();
  try {
    await new Promise<void>((listo, falla) => {
      nuevo.addEventListener("message", ({ data }: MessageEvent<Entrega>) => {
        if (data.tipo === "lista") listo();
        else if (data.tipo === "falla") falla(new Error("La voz no abrió."));
        else dichas.set(data.oracion, data.sonido);
      });
      nuevo.addEventListener("error", () => falla(new Error("La voz no arrancó.")));
      nuevo.postMessage({ tipo: "abrir", archivos } satisfies Encargo, { transfer: archivos });
    });
  } catch (error) {
    sirve = false;
    nuevo.terminate();
    throw error;
  }
  return nuevo;
}

// Lo que contesta la IA se empieza a preparar apenas llega, oración por oración.
export function enVivo(oracion: string): Sonido | "en camino" | null {
  if (!taller) {
    void bajarLaVoz();
    return null;
  }
  const dicha = dichas.get(oracion);
  if (dicha !== undefined) return dicha;
  dichas.set(oracion, "en camino");
  taller.postMessage({ tipo: "decir", oracion } satisfies Encargo);
  return "en camino";
}
