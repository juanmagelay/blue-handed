import aula from "../sonido/grabaciones/aula.mp3";
import recreo from "../sonido/grabaciones/recreo.mp3";
import { enBucle, HZ } from "../sonido/sintesis";
import type { Armada } from "../sonido/taller";

// La música y el timbre, que se arman con cuentas, y los murmullos, que son grabaciones. Hasta que llegan, no se oyen.

const GRABADAS = { aula, recreo };
const HZ_DE_LAS_GRABADAS = 24000;

export type Muestra = Armada["nombre"] | keyof typeof GRABADAS;

const listas = new Map<Muestra, AudioBuffer>();
const esperan: (() => void)[] = [];

export const muestra = (nombre: Muestra) => listas.get(nombre) ?? null;
export const alLlegar = (hacer: () => void) => void esperan.push(hacer);

export function guardar(nombre: Muestra, canales: readonly Float32Array<ArrayBuffer>[], hz: number): void {
  const lista = new AudioBuffer({ numberOfChannels: canales.length, length: canales[0]!.length, sampleRate: hz });
  canales.forEach((canal, i) => lista.copyToChannel(canal, i));
  listas.set(nombre, lista);
  for (const hacer of esperan) hacer();
}

// Se preparan mientras se lee la primera pantalla. Si algo falla, el juego sigue sin eso.
export function prepararMuestras(): void {
  try {
    const taller = new Worker(new URL("../sonido/taller.ts", import.meta.url), { type: "module" });
    taller.addEventListener("message", ({ data }: MessageEvent<Armada | null>) => {
      if (data) guardar(data.nombre, [data.izquierda, data.derecha], HZ);
      else taller.terminate();
    });
  } catch {
    // Sin música ni timbre.
  }
  for (const [nombre, direccion] of Object.entries(GRABADAS) as [keyof typeof GRABADAS, string][]) {
    void traer(nombre, direccion).catch(() => {});
  }
}

async function traer(nombre: Muestra, direccion: string): Promise<void> {
  const respuesta = await fetch(direccion);
  if (!respuesta.ok) return;
  // Este contexto no suena, así que sirve antes del primer toque.
  const lector = new OfflineAudioContext(2, 1, HZ_DE_LAS_GRABADAS);
  const grabada = await lector.decodeAudioData(await respuesta.arrayBuffer());
  const canales = Array.from({ length: grabada.numberOfChannels }, (_, i) => enBucle(grabada.getChannelData(i), grabada.sampleRate));
  guardar(nombre, canales, grabada.sampleRate);
}
