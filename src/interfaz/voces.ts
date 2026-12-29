import type { Fija, NombreDePaquete } from "../voz/fijas";
import despacho from "../voz/grabadas/despacho.paq?url";
import final from "../voz/grabadas/final.paq?url";
import llanto from "../voz/grabadas/llanto.paq?url";
import pasillo from "../voz/grabadas/pasillo.paq?url";
import { claveDe } from "../voz/oraciones";
import { desempaquetar, HZ, type Paquete, type Sonido } from "../voz/paquete";
import { dejarLugar, hacerLugar, losParlantes, sinFrenar } from "./audio";
import { enVivo } from "./voz-de-norma";

// Las voces de los personajes. Lo que ya está escrito viene preparado, y se baja un rato antes de que haga falta.
// Lo que inventa la IA lo dice la voz de Norma, si ya llegó. Si no hay voz, el juego sigue con sílabas.

const PAQUETES: Record<NombreDePaquete | "llanto", string> = { llanto, pasillo, despacho, final };
// Por encima de la música y por debajo del golpe del frasco.
const VOLUMEN = 0.4;

export interface Voz {
  lista: AudioBuffer;
  // Cuándo empieza y cuándo termina de hablar, en segundos.
  habla: readonly [number, number];
}

const abiertos: Paquete[] = [];
const armadas = new Map<string, Voz>();
let faltan: (keyof typeof PAQUETES)[] = [];
const pedidos = new Set<string>();
let bajando = false;

// De a uno y en orden, así llega antes lo que hace falta antes.
export function traerVoces(...nombres: (keyof typeof PAQUETES)[]): Promise<void> {
  for (const nombre of nombres) {
    if (pedidos.has(nombre)) continue;
    pedidos.add(nombre);
    faltan.push(nombre);
  }
  return bajar();
}

async function bajar(): Promise<void> {
  if (bajando) return;
  bajando = true;
  const ahora = faltan;
  faltan = [];
  for (const nombre of ahora) {
    try {
      const respuesta = await fetch(PAQUETES[nombre]);
      if (!respuesta.ok) throw new Error(String(respuesta.status));
      abiertos.push(desempaquetar(await respuesta.arrayBuffer()));
    } catch {
      // Se vuelve a pedir la próxima vez que haga falta.
      pedidos.delete(nombre);
    }
  }
  bajando = false;
  if (faltan.length) await bajar();
}

// Una voz ya lista, si llegó. Recién acá se descomprime.
export const grabada = (clave: string): Voz | null => sinFrenar(() => buscar(clave));
function buscar(clave: string): Voz | null {
  const lista = armadas.get(clave);
  if (lista) return lista;
  for (const paquete of abiertos) {
    const sonido = paquete.abrir(clave);
    if (sonido) return armar(clave, sonido);
  }
  return null;
}

function armar(clave: string, { onda, habla }: Sonido): Voz {
  const lista = new AudioBuffer({ length: onda.length, sampleRate: HZ });
  lista.copyToChannel(onda, 0);
  const voz = { lista, habla };
  armadas.set(clave, voz);
  return voz;
}

// La voz de una oración: lista, en camino, o ninguna.
export function vozDe({ quien, oracion }: Fija): Voz | "en camino" | null {
  const clave = claveDe(quien, oracion);
  const lista = grabada(clave);
  if (lista || quien !== "norma") return lista;
  const dicha = enVivo(oracion);
  return dicha && dicha !== "en camino" ? sinFrenar(() => armar(clave, dicha)) : dicha;
}

// Si no está escrita de antes, se empieza a preparar.
export function pedirVoz({ quien, oracion }: Fija): void {
  const clave = claveDe(quien, oracion);
  if (quien === "norma" && !abiertos.some(({ claves }) => claves.includes(clave))) enVivo(oracion);
}

export interface Sonando {
  // Cuántos segundos van.
  va(): number;
  cortar(): void;
}

// Si no puede sonar, no devuelve nada y siguen las sílabas.
export const sonarVoz = (voz: Voz): Sonando | null => sinFrenar(() => empezar(voz));
function empezar({ lista }: Voz): Sonando | null {
  const parlantes = losParlantes();
  if (!parlantes) return null;
  const { contexto, ruidos } = parlantes;
  const fuente = new AudioBufferSourceNode(contexto, { buffer: lista });
  const volumen = new GainNode(contexto, { gain: VOLUMEN });
  fuente.connect(volumen).connect(ruidos);
  const desde = contexto.currentTime;
  fuente.start(desde);
  hacerLugar(desde, lista.duration);
  return {
    va: () => contexto.currentTime - desde,
    cortar() {
      const ahora = contexto.currentTime;
      if (ahora >= desde + lista.duration) return;
      sinFrenar(() => {
        // Baja en un instante y no de golpe, que haría un chasquido.
        volumen.gain.setTargetAtTime(0, ahora, 0.02);
        fuente.stop(ahora + 0.15);
        dejarLugar();
      });
    },
  };
}
