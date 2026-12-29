// Las cuentas de la red que imagina la voz. Son funciones puras: entran números y salen números.
//
// Adaptado de tiny-voca (Muhammed Nazeem), licencia Apache 2.0, ver public/voces/LICENCIAS.txt. Cambios: pasado a TypeScript,
// partido en archivos chicos y sin los cronómetros.

export type Numeros = Float32Array<ArrayBuffer>;

export interface Capa {
  peso: Numeros;
  suma: Numeros;
  forma: readonly number[];
}

export interface Bloque {
  norma1: Capa;
  qkv: Capa;
  sale: Capa;
  norma2: Capa;
  cerca: Capa;
  abre: Capa;
  cierra: Capa;
}

export interface Pila {
  norma: Capa;
  bloques: readonly Bloque[];
}

// De a cuatro columnas y dos filas por vez: es la misma cuenta, pero mucho más rápida.
function multiplicar(x: Numeros, cuantos: number, peso: Numeros, suma: Numeros, salen: number, entran: number): Numeros {
  const y = new Float32Array(cuantos * salen);
  const cuatro = new Float64Array(4 * entran);
  for (let t = 0; t < cuantos; t += 4) {
    const t1 = Math.min(t + 1, cuantos - 1);
    const t2 = Math.min(t + 2, cuantos - 1);
    const t3 = Math.min(t + 3, cuantos - 1);
    for (let i = 0; i < entran; i++) {
      cuatro[4 * i] = x[t * entran + i]!;
      cuatro[4 * i + 1] = x[t1 * entran + i]!;
      cuatro[4 * i + 2] = x[t2 * entran + i]!;
      cuatro[4 * i + 3] = x[t3 * entran + i]!;
    }
    for (let o = 0; o < salen; o += 2) {
      const p = Math.min(o + 1, salen - 1);
      let a0 = suma[o]!;
      let a1 = a0;
      let a2 = a0;
      let a3 = a0;
      let b0 = suma[p]!;
      let b1 = b0;
      let b2 = b0;
      let b3 = b0;
      for (let i = 0, w = o * entran, u = p * entran; i < 4 * entran; i += 4, w++, u++) {
        const v = peso[w]!;
        const z = peso[u]!;
        const x0 = cuatro[i]!;
        const x1 = cuatro[i + 1]!;
        const x2 = cuatro[i + 2]!;
        const x3 = cuatro[i + 3]!;
        a0 += v * x0;
        a1 += v * x1;
        a2 += v * x2;
        a3 += v * x3;
        b0 += z * x0;
        b1 += z * x1;
        b2 += z * x2;
        b3 += z * x3;
      }
      y[t * salen + o] = a0;
      y[t1 * salen + o] = a1;
      y[t2 * salen + o] = a2;
      y[t3 * salen + o] = a3;
      y[t * salen + p] = b0;
      y[t1 * salen + p] = b1;
      y[t2 * salen + p] = b2;
      y[t3 * salen + p] = b3;
    }
  }
  return y;
}

export const lineal = (x: Numeros, cuantos: number, { peso, suma, forma }: Capa) =>
  multiplicar(x, cuantos, peso, suma, forma[0]!, forma[1]!);

export function normalizar(x: Numeros, cuantos: number, { peso, suma }: Capa): Numeros {
  const ancho = peso.length;
  const y = new Float32Array(x.length);
  for (let t = 0; t < cuantos; t++) {
    const fila = t * ancho;
    let media = 0;
    let varia = 0;
    for (let i = 0; i < ancho; i++) media += x[fila + i]!;
    media /= ancho;
    for (let i = 0; i < ancho; i++) varia += (x[fila + i]! - media) ** 2;
    const escala = 1 / Math.sqrt(varia / ancho + 1e-5);
    for (let i = 0; i < ancho; i++) y[fila + i] = (x[fila + i]! - media) * escala * peso[i]! + suma[i]!;
  }
  return y;
}

function erf(x: number): number {
  if (Math.abs(x) > 6) return Math.sign(x);
  let termino = x;
  let total = x;
  for (let n = 1; Math.abs(termino) > 1e-17 * Math.abs(total); n++) total += termino *= (2 * x * x) / (2 * n + 1);
  return (2 / Math.sqrt(Math.PI)) * Math.exp(-x * x) * total;
}

let tablaGelu: Float64Array | null = null;
export function gelu(x: Numeros): Numeros {
  const tabla = (tablaGelu ??= Float64Array.from({ length: 16 * 4096 + 1 }, (_, n) => {
    const v = n / 4096 - 8;
    return 0.5 * v * (1 + erf(v / Math.SQRT2));
  }));
  for (let i = 0; i < x.length; i++) {
    if (x[i]! >= 8) continue;
    const donde = (Math.max(x[i]!, -8) + 8) * 4096;
    const abajo = Math.floor(donde);
    x[i] = tabla[abajo]! + (donde - abajo) * (tabla[abajo + 1]! - tabla[abajo]!);
  }
  return x;
}

export function convolucion(x: Numeros, cuantos: number, { peso, suma, forma }: Capa): Numeros {
  const [salen, entran, toma] = forma as [number, number, number];
  const y = new Float32Array(cuantos * salen);
  const alcance = toma >> 1;
  for (let t = 0; t < cuantos; t++) {
    const primero = Math.max(0, alcance - t);
    const ultimo = Math.min(toma, cuantos + alcance - t);
    for (let o = 0; o < salen; o++) {
      let total = suma[o]!;
      for (let k = primero; k < ultimo; k++) {
        const fila = (t + k - alcance) * entran;
        for (let i = 0; i < entran; i++) total += peso[(o * entran + i) * toma + k]! * x[fila + i]!;
      }
      y[t * salen + o] = total;
    }
  }
  return y;
}

// Cada canal mira solo a sus vecinos en el tiempo.
function vecinos(x: Numeros, cuantos: number, { peso, suma, forma }: Capa): Numeros {
  const canales = forma[0]!;
  const toma = forma[2]!;
  const y = new Float32Array(cuantos * canales);
  const alcance = toma >> 1;
  for (let t = 0; t < cuantos; t++) {
    const primero = Math.max(0, alcance - t);
    const ultimo = Math.min(toma, cuantos + alcance - t);
    for (let c = 0; c < canales; c++) {
      let total = suma[c]!;
      for (let k = primero; k < ultimo; k++) total += peso[c * toma + k]! * x[(t + k - alcance) * canales + c]!;
      y[t * canales + c] = total;
    }
  }
  return y;
}

function atencion(x: Numeros, cuantos: number, bloque: Bloque, cabezas: number, giros: Float64Array): Numeros {
  const canales = bloque.sale.forma[0]!;
  const ancho = canales / cabezas;
  const nada = new Float32Array(Math.max(cuantos, ancho));
  const qkv = lineal(x, cuantos, bloque.qkv);
  const mezcla = new Float32Array(cuantos * canales);
  const escala = 1 / Math.sqrt(ancho);
  const preguntas = new Float32Array(cuantos * ancho);
  const claves = new Float32Array(cuantos * ancho);
  const valores = new Float32Array(ancho * cuantos);
  for (let h = 0; h < cabezas; h++) {
    for (let t = 0; t < cuantos; t++) {
      const q = t * 3 * canales + h * ancho;
      const k = q + canales;
      const v = k + canales;
      const fila = t * ancho;
      for (let i = 0; i < ancho; i += 2) {
        const cos = giros[fila + i]!;
        const sen = giros[fila + i + 1]!;
        preguntas[fila + i] = qkv[q + i]! * cos - qkv[q + i + 1]! * sen;
        preguntas[fila + i + 1] = qkv[q + i]! * sen + qkv[q + i + 1]! * cos;
        claves[fila + i] = qkv[k + i]! * cos - qkv[k + i + 1]! * sen;
        claves[fila + i + 1] = qkv[k + i]! * sen + qkv[k + i + 1]! * cos;
      }
      for (let i = 0; i < ancho; i++) valores[i * cuantos + t] = qkv[v + i]!;
    }
    const partes = multiplicar(preguntas, cuantos, claves, nada, cuantos, ancho);
    for (let t = 0; t < cuantos; t++) {
      const fila = t * cuantos;
      let mayor = -Infinity;
      let total = 0;
      for (let j = 0; j < cuantos; j++) mayor = Math.max(mayor, partes[fila + j]!);
      for (let j = 0; j < cuantos; j++) total += partes[fila + j] = Math.exp((partes[fila + j]! - mayor) * escala);
      for (let j = 0; j < cuantos; j++) partes[fila + j]! /= total;
    }
    const junto = multiplicar(partes, cuantos, valores, nada, ancho, cuantos);
    for (let t = 0; t < cuantos; t++) mezcla.set(junto.subarray(t * ancho, (t + 1) * ancho), t * canales + h * ancho);
  }
  return lineal(mezcla, cuantos, bloque.sale);
}

export function sumar(x: Numeros, y: Numeros): Numeros {
  for (let i = 0; i < x.length; i++) x[i]! += y[i]!;
  return x;
}

// Cambia lo que recibe en `x`.
export function pensar(x: Numeros, cuantos: number, pila: Pila, cabezas: number): Numeros {
  const ancho = pila.norma.peso.length / cabezas;
  const giros = new Float64Array(cuantos * ancho);
  for (let t = 0; t < cuantos; t++) {
    for (let i = 0; i < ancho; i += 2) {
      giros[t * ancho + i] = Math.cos(t / 10000 ** (i / ancho));
      giros[t * ancho + i + 1] = Math.sin(t / 10000 ** (i / ancho));
    }
  }
  for (const bloque of pila.bloques) {
    sumar(x, atencion(normalizar(x, cuantos, bloque.norma1), cuantos, bloque, cabezas, giros));
    const cerca = vecinos(normalizar(x, cuantos, bloque.norma2), cuantos, bloque.cerca);
    sumar(x, lineal(gelu(lineal(cerca, cuantos, bloque.abre)), cuantos, bloque.cierra));
  }
  return normalizar(x, cuantos, pila.norma);
}

// ---------- Fourier

const tablas = new Map<number, { cos: Float64Array; sen: Float64Array }>();
function tablaDe(largo: number) {
  let tabla = tablas.get(largo);
  if (!tabla) {
    const giro = (k: number) => (-2 * Math.PI * k) / largo;
    tabla = {
      cos: Float64Array.from({ length: largo / 2 }, (_, k) => Math.cos(giro(k))),
      sen: Float64Array.from({ length: largo / 2 }, (_, k) => Math.sin(giro(k))),
    };
    tablas.set(largo, tabla);
  }
  return tabla;
}

// Pasa de una onda a sus frecuencias, en el mismo lugar. El largo tiene que ser una potencia de dos.
export function fourier(re: Float64Array, im: Float64Array): void {
  const largo = re.length;
  const { cos, sen } = tablaDe(largo);
  for (let i = 1, j = 0; i < largo; i++) {
    let bit = largo >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const [a, b] = [re[i]!, im[i]!];
      re[i] = re[j]!;
      im[i] = im[j]!;
      re[j] = a;
      im[j] = b;
    }
  }
  for (let tramo = 2; tramo <= largo; tramo *= 2) {
    const medio = tramo / 2;
    const salto = largo / tramo;
    for (let k = 0; k < medio; k++) {
      const c = cos[k * salto]!;
      const s = sen[k * salto]!;
      for (let a = k; a < largo; a += tramo) {
        const b = a + medio;
        const x = re[b]! * c - im[b]! * s;
        const y = re[b]! * s + im[b]! * c;
        re[b] = re[a]! - x;
        im[b] = im[a]! - y;
        re[a]! += x;
        im[a]! += y;
      }
    }
  }
}
