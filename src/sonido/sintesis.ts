// Lo básico para armar sonido con cuentas: ruido, filtros, eco y una pista donde ir poniendo cosas.
// Son cuentas y nada más: no usan el navegador.

// La mitad de un CD. Alcanza, pesa la mitad y le saca brillo, como en los juegos de PlayStation 1.
export const HZ = 22050;

export type Onda = Float32Array;
export type Azar = () => number;

// Con la misma semilla siempre sale igual.
export function azarDe(semilla: number): Azar {
  let s = semilla | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const entre = (azar: Azar, de: number, a: number) => de + azar() * (a - de);
export const suave = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

// Un modo de algo que se golpea o se puntea: un tono puro que se apaga solo. `tau` es cuánto tarda en caer a un tercio.
export function sumarModo(onda: Onda, desde: number, hz: number, volumen: number, tau: number): void {
  if (hz >= HZ * 0.46) return;
  const giro = (2 * Math.PI * hz) / HZ;
  const baja = Math.exp(-1 / (tau * HZ));
  const a = 2 * baja * Math.cos(giro);
  const b = -baja * baja;
  // Arranca en cero, así no hace un chasquido.
  let antes = 0;
  let ahora = volumen * baja * Math.sin(giro);
  const hasta = Math.min(onda.length, desde + Math.ceil(tau * HZ * 8));
  for (let i = desde + 1; i < hasta; i++) {
    onda[i]! += ahora;
    const sigue = a * ahora + b * antes;
    antes = ahora;
    ahora = sigue;
  }
}

// Diente de sierra sin los tonos falsos que aparecen al hacerlo de forma directa.
export function sierra(fase: number, paso: number): number {
  let y = 2 * fase - 1;
  if (fase < paso) {
    const t = fase / paso;
    y -= t + t - t * t - 1;
  } else if (fase > 1 - paso) {
    const t = (fase - 1) / paso;
    y -= t * t + t + t + 1;
  }
  return y;
}

// Deja pasar lo que está cerca de un tono.
export class Banda {
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;
  private b = 0;
  private a1 = 0;
  private a2 = 0;
  poner(hz: number, ancho: number): void {
    const w = (2 * Math.PI * Math.min(hz, HZ * 0.45)) / HZ;
    const al = (Math.sin(w) * ancho) / (2 * hz);
    this.b = al / (1 + al);
    this.a1 = (2 * Math.cos(w)) / (1 + al);
    this.a2 = (al - 1) / (1 + al);
  }
  pasar(x: number): number {
    const y = this.b * (x - this.x2) + this.a1 * this.y1 + this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

export interface Pista {
  izquierda: Onda;
  derecha: Onda;
  // Si se repite, lo que se pasa del final cae en el principio. Por eso no se nota el corte.
  vuelve: boolean;
}

export const crearPista = (segundos: number, vuelve: boolean): Pista => ({
  izquierda: new Float32Array(Math.round(segundos * HZ)),
  derecha: new Float32Array(Math.round(segundos * HZ)),
  vuelve,
});

// `lado` va de -1, todo a la izquierda, a 1, todo a la derecha.
export function poner({ izquierda, derecha, vuelve }: Pista, onda: Onda, segundos: number, volumen: number, lado = 0): void {
  const total = izquierda.length;
  const angulo = ((lado + 1) * Math.PI) / 4;
  const vi = volumen * Math.cos(angulo) * Math.SQRT2;
  const vd = volumen * Math.sin(angulo) * Math.SQRT2;
  let donde = Math.round(segundos * HZ);
  for (let i = 0; i < onda.length; i++, donde++) {
    if (donde >= total) {
      if (!vuelve) return;
      donde -= total;
    }
    izquierda[donde]! += onda[i]! * vi;
    derecha[donde]! += onda[i]! * vd;
  }
}

// Recorre la pista. Si se repite, primero da una vuelta en silencio, para que el final ya esté sonando en el principio.
function recorrer({ izquierda, vuelve }: Pista, paso: (i: number, seOye: boolean) => void): void {
  const total = izquierda.length;
  if (vuelve) for (let i = 0; i < total; i++) paso(i, false);
  for (let i = 0; i < total; i++) paso(i, true);
}

// El eco de un lugar. `largo` de 0 a 1 es cuánto dura y `apaga` es cuánto brillo pierde.
export function conEco(pista: Pista, cuanto: number, largo: number, apaga: number): void {
  const { izquierda, derecha } = pista;
  const lado = (corrido: number) => {
    const peines = [558, 594, 638, 678, 711, 745, 778, 808].map((n) => ({ m: new Float32Array(n + corrido), i: 0, bajo: 0 }));
    const pasos = [278, 220, 170, 112].map((n) => ({ m: new Float32Array(n + corrido), i: 0 }));
    return (x: number) => {
      let y = 0;
      for (const p of peines) {
        const sale = p.m[p.i]!;
        p.bajo = sale * (1 - apaga) + p.bajo * apaga;
        p.m[p.i] = x + p.bajo * largo;
        p.i = p.i + 1 === p.m.length ? 0 : p.i + 1;
        y += sale;
      }
      for (const p of pasos) {
        const guardado = p.m[p.i]!;
        p.m[p.i] = y + guardado * 0.5;
        p.i = p.i + 1 === p.m.length ? 0 : p.i + 1;
        y = guardado - y;
      }
      return y * 0.06;
    };
  };
  const ecoIzquierdo = lado(0);
  const ecoDerecho = lado(12);
  const mojada = { i: new Float32Array(izquierda.length), d: new Float32Array(izquierda.length) };
  recorrer(pista, (i, seOye) => {
    const x = izquierda[i]! + derecha[i]!;
    const a = ecoIzquierdo(x);
    const b = ecoDerecho(x);
    if (!seOye) return;
    mojada.i[i] = a;
    mojada.d[i] = b;
  });
  for (let i = 0; i < izquierda.length; i++) {
    izquierda[i] = izquierda[i]! + mojada.i[i]! * cuanto;
    derecha[i] = derecha[i]! + mojada.d[i]! * cuanto;
  }
}

// Saca los agudos, como una puerta cerrada. Cada pasada los baja más.
export function apagar(pista: Pista, hz: number, pasadas = 1): void {
  const k = 1 - Math.exp((-2 * Math.PI * hz) / HZ);
  for (let n = 0; n < pasadas; n++) {
    let a = 0;
    let b = 0;
    recorrer(pista, (i, seOye) => {
      a += (pista.izquierda[i]! - a) * k;
      b += (pista.derecha[i]! - b) * k;
      if (!seOye) return;
      pista.izquierda[i] = a;
      pista.derecha[i] = b;
    });
  }
}

// Saca lo muy grave, que en un parlante chico solo hace vibrar.
export function sinGraves(pista: Pista, hz: number): void {
  const k = 1 - Math.exp((-2 * Math.PI * hz) / HZ);
  let a = 0;
  let b = 0;
  recorrer(pista, (i, seOye) => {
    a += (pista.izquierda[i]! - a) * k;
    b += (pista.derecha[i]! - b) * k;
    if (!seOye) return;
    pista.izquierda[i] = pista.izquierda[i]! - a;
    pista.derecha[i] = pista.derecha[i]! - b;
  });
}

// Lleva la pista a un volumen parejo sin que nada sature.
export function nivelar(pista: Pista, decibeles: number, techo = 0.84): void {
  const { izquierda, derecha } = pista;
  let suma = 0;
  let cuantas = 0;
  let pico = 0;
  for (let i = 0; i < izquierda.length; i++) {
    const [a, b] = [izquierda[i]!, derecha[i]!];
    pico = Math.max(pico, Math.abs(a), Math.abs(b));
    if (Math.abs(a) + Math.abs(b) < 1e-4) continue;
    suma += (a * a + b * b) / 2;
    cuantas++;
  }
  const k = Math.min(10 ** (decibeles / 20) / Math.sqrt(suma / Math.max(1, cuantas)), techo / pico);
  for (let i = 0; i < izquierda.length; i++) {
    izquierda[i] = izquierda[i]! * k;
    derecha[i] = derecha[i]! * k;
  }
}

// Hace que una grabación se pueda repetir sin que se note: el final se va mezclando con el principio.
const CRUCE = 1.5;
// Lo primero y lo último de un MP3 puede venir incompleto.
const BORDE = 0.1;
export function enBucle(canal: Onda, hz: number): Float32Array<ArrayBuffer> {
  const borde = Math.round(BORDE * hz);
  const cruce = Math.round(CRUCE * hz);
  const largo = canal.length - 2 * borde - cruce;
  const vuelta = new Float32Array(largo);
  for (let i = 0; i < largo; i++) vuelta[i] = canal[borde + i]!;
  for (let i = 0; i < cruce; i++) {
    const angulo = (i / cruce) * (Math.PI / 2);
    vuelta[i] = vuelta[i]! * Math.sin(angulo) + canal[borde + largo + i]! * Math.cos(angulo);
  }
  return vuelta;
}
