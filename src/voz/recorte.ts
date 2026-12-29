import type { Numeros } from "./cuentas";
import { HZ } from "./paquete";

// Deja a todas las voces igual de fuertes y les saca el silencio de las puntas.

const FUERZA = 10 ** (-20 / 20);
const PICO = 0.92;
const VENTANA = Math.round(HZ / 100);
const ANTES = 4;
const DESPUES = 12;

export interface Recorte {
  onda: Numeros;
  // Cuándo empieza y cuándo termina de hablar, en segundos.
  habla: readonly [number, number];
}

export function recortar(onda: Numeros): Recorte {
  const fuerza = Array.from({ length: Math.floor(onda.length / VENTANA) }, (_, v) => {
    let suma = 0;
    for (let n = v * VENTANA; n < (v + 1) * VENTANA; n++) suma += onda[n]! ** 2;
    return suma / VENTANA;
  });
  const mayor = Math.max(...fuerza);
  if (!(mayor > 0)) return { onda, habla: [0, 0] };
  const seOye = (f: number) => f > mayor * 10 ** -3.6;
  const primera = fuerza.findIndex(seOye);
  const ultima = fuerza.findLastIndex(seOye);
  const desde = Math.max(0, primera - ANTES) * VENTANA;
  const hasta = Math.min(onda.length, (ultima + 1 + DESPUES) * VENTANA);
  // Se mide solo mientras habla: una pausa en el medio no la hace más fuerte.
  const hablando = fuerza.filter((f) => f > mayor * 10 ** -2.5);
  const media = Math.sqrt(hablando.reduce((suma, f) => suma + f, 0) / hablando.length);
  let pico = 0;
  for (let n = desde; n < hasta; n++) pico = Math.max(pico, Math.abs(onda[n]!));
  const volumen = Math.min(FUERZA / media, PICO / pico);
  const sale = onda.slice(desde, hasta);
  const punta = Math.min(VENTANA * 2, sale.length >> 1);
  for (let n = 0; n < sale.length; n++) sale[n]! *= volumen * Math.min(1, n / punta, (sale.length - 1 - n) / punta);
  return { onda: sale, habla: [(primera * VENTANA - desde) / HZ, ((ultima + 1) * VENTANA - desde) / HZ] };
}
