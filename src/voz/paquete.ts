import { comprimir, descomprimir } from "./compresor";
import type { Numeros } from "./cuentas";

// Varias voces en un solo archivo: una ficha en texto con lo que hay, y después cada una comprimida.

export const HZ = 24000;
const MARCA = "PAQ1";

export interface Sonido {
  onda: Numeros;
  // Cuándo empieza y cuándo termina de hablar, en segundos. Antes o después puede haber un sollozo.
  habla: readonly [number, number];
}

interface Ficha {
  clave: string;
  muestras: number;
  habla: readonly [number, number];
  bytes: number;
}

export interface Paquete {
  claves: readonly string[];
  // Recién acá se descomprime.
  abrir(clave: string): Sonido | null;
}

export function empaquetar(sonidos: ReadonlyMap<string, Sonido>): Uint8Array<ArrayBuffer> {
  const comprimidos = [...sonidos].map(([clave, { onda, habla }]) => ({ clave, habla, muestras: onda.length, datos: comprimir(onda) }));
  const redondo = (s: number) => Math.round(s * 1000) / 1000;
  const fichas = comprimidos.map(({ clave, muestras, habla: [de, a], datos }): Ficha => ({ clave, muestras, habla: [redondo(de), redondo(a)], bytes: datos.length }));
  const texto = new TextEncoder().encode(JSON.stringify(fichas));
  const sale = new Uint8Array(8 + texto.length + comprimidos.reduce((suma, { datos }) => suma + datos.length, 0));
  sale.set(new TextEncoder().encode(MARCA), 0);
  new DataView(sale.buffer).setUint32(4, texto.length, true);
  sale.set(texto, 8);
  let lugar = 8 + texto.length;
  for (const { datos } of comprimidos) {
    sale.set(datos, lugar);
    lugar += datos.length;
  }
  return sale;
}

export function desempaquetar(archivo: ArrayBuffer): Paquete {
  const letras = (desde: number, cuantas: number) => new TextDecoder().decode(new Uint8Array(archivo, desde, cuantas));
  if (archivo.byteLength < 8 || letras(0, 4) !== MARCA) throw new Error("No es un paquete de voces.");
  const largo = new DataView(archivo).getUint32(4, true);
  const fichas = new Map<string, Ficha & { desde: number }>();
  let desde = 8 + largo;
  for (const ficha of JSON.parse(letras(8, largo)) as Ficha[]) {
    fichas.set(ficha.clave, { ...ficha, desde });
    desde += ficha.bytes;
  }
  if (desde !== archivo.byteLength) throw new Error("El paquete de voces está cortado.");
  return {
    claves: [...fichas.keys()],
    abrir(clave) {
      const ficha = fichas.get(clave);
      if (!ficha) return null;
      return { onda: descomprimir(new Uint8Array(archivo, ficha.desde, ficha.bytes), ficha.muestras), habla: ficha.habla };
    },
  };
}
