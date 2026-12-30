import type { Numeros } from "./cuentas";
import type { Tabla } from "./habla";
import type { Configuracion } from "./motor";

// Cómo se guarda la voz: una ficha en texto y después puros números. No hay nada que se ejecute.
// Las tablas grandes van en 8 bits, de a 32 números con su escala. Las chicas, en 16.

const MARCA = "VOZ1";
const GRUPO = 32;

interface Ficha {
  configuracion: Configuracion;
  tablas: { nombre: string; forma: readonly number[]; bits: 8 | 16 }[];
}

const cantidad = (forma: readonly number[]) => forma.reduce((a, b) => a * b, 1);
const pesa = (forma: readonly number[], bits: 8 | 16) =>
  bits === 16 ? cantidad(forma) * 2 : cantidad(forma) + Math.ceil(cantidad(forma) / GRUPO) * 2;

export function guardar(configuracion: Configuracion, tablas: ReadonlyMap<string, Tabla>): Uint8Array<ArrayBuffer> {
  const ficha: Ficha = {
    configuracion,
    tablas: [...tablas].map(([nombre, { forma }]) => ({ nombre, forma, bits: forma.length === 2 && cantidad(forma) >= 8192 ? 8 : 16 })),
  };
  const texto = new TextEncoder().encode(JSON.stringify(ficha));
  const sale = new Uint8Array(8 + texto.length + ficha.tablas.reduce((suma, { forma, bits }) => suma + pesa(forma, bits), 0));
  const vista = new DataView(sale.buffer);
  sale.set(new TextEncoder().encode(MARCA), 0);
  vista.setUint32(4, texto.length, true);
  sale.set(texto, 8);
  let lugar = 8 + texto.length;
  for (const { nombre, bits } of ficha.tablas) {
    const { datos } = tablas.get(nombre)!;
    if (bits === 16) {
      for (const x of datos) {
        vista.setUint16(lugar, aMedia(x), true);
        lugar += 2;
      }
      continue;
    }
    for (let i = 0; i < datos.length; i += GRUPO) {
      const grupo = datos.subarray(i, i + GRUPO);
      const media = aMedia(grupo.reduce((mayor, x) => Math.max(mayor, Math.abs(x)), 0) / 127);
      const escala = deMedia(media);
      vista.setUint16(lugar, media, true);
      lugar += 2;
      for (const x of grupo) vista.setInt8(lugar++, escala ? Math.max(-127, Math.min(127, Math.round(x / escala))) : 0);
    }
  }
  return sale;
}

export function abrir(archivo: ArrayBuffer): { configuracion: Configuracion; tablas: Map<string, Tabla> } {
  const vista = new DataView(archivo);
  const letras = (desde: number, cuantas: number) => new TextDecoder().decode(new Uint8Array(archivo, desde, cuantas));
  if (archivo.byteLength < 8 || letras(0, 4) !== MARCA) throw new Error("No es un archivo de voz.");
  const largo = vista.getUint32(4, true);
  const { configuracion, tablas } = JSON.parse(letras(8, largo)) as Ficha;
  let lugar = 8 + largo;
  const abiertas = new Map<string, Tabla>();
  for (const { nombre, forma, bits } of tablas) {
    const datos: Numeros = new Float32Array(cantidad(forma));
    for (let i = 0; i < datos.length; i++) {
      if (bits === 16) {
        datos[i] = deMedia(vista.getUint16(lugar, true));
        lugar += 2;
        continue;
      }
      const escala = deMedia(vista.getUint16(lugar, true));
      lugar += 2;
      const hasta = Math.min(i + GRUPO, datos.length);
      for (let k = i; k < hasta; k++) datos[k] = escala * vista.getInt8(lugar++);
      i = hasta - 1;
    }
    abiertas.set(nombre, { forma, datos });
  }
  if (lugar !== archivo.byteLength) throw new Error("El archivo de voz está cortado.");
  return { configuracion, tablas: abiertas };
}

// ---------- Números de 16 bits

function deMedia(bits: number): number {
  const exponente = (bits >> 10) & 31;
  const parte = bits & 1023;
  const signo = bits >> 15 ? -1 : 1;
  return exponente ? signo * (1 + parte / 1024) * 2 ** (exponente - 15) : signo * parte * 2 ** -24;
}

function aMedia(x: number): number {
  const signo = x < 0 ? 0x8000 : 0;
  const grande = Math.abs(x);
  if (grande < 2 ** -14) return signo | Math.round(grande * 2 ** 24);
  const exponente = Math.floor(Math.log2(grande));
  if (exponente > 15) throw new Error("Un número no entra en 16 bits.");
  // Si al redondear pasa al siguiente exponente, la suma ya lo deja bien.
  return signo | (((exponente + 15) << 10) + Math.round((grande / 2 ** exponente - 1) * 1024));
}
