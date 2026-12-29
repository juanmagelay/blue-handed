import { fourier, type Numeros } from "./cuentas";

// Achica una voz para que pese poco y la vuelve a armar. Es propio y son solo cuentas: anda igual en todos los navegadores
// y no depende de qué formatos sepa leer cada uno. Pierde lo que el oído no nota, como un MP3.
//
// La onda se corta en ventanas que se pisan, cada una se pasa a frecuencias, y cada zona se redondea
// hasta dejar el error bien por debajo de lo que suena ahí. Lo que queda se escribe con la menor cantidad de bits posible.

const N = 256;
// Dónde empieza cada zona. Son más finas en los graves, como el oído.
const ZONAS = [0, 2, 4, 6, 8, 10, 12, 15, 18, 22, 26, 31, 37, 44, 52, 62, 74, 88, 105, 125, 149, 177, 210, N];
const CUANTAS = ZONAS.length - 1;
// Cuántos decibeles por debajo de la voz queda el error, de los graves a los agudos, y lo que ya no se oye.
const margen = (zona: number) => 22 - (9 * zona) / CUANTAS;
const PISO = 10 ** (-78 / 10) * (N / 2);
// Cada escalón de redondeo es 1,5 decibeles más grueso que el anterior.
const paso = (escalon: number) => 2 ** (escalon / 4) * 1e-4;
const NADA = 0;
const ESCALONES = 64;

const ventana = Float64Array.from({ length: 2 * N }, (_, n) => Math.sin((Math.PI * (n + 0.5)) / (2 * N)));
const CORRIDO = 0.5 + N / 2;

export function comprimir(onda: Numeros): Uint8Array<ArrayBuffer> {
  const escribe = escritor();
  const modelo = crearModelo();
  const re = new Float64Array(2 * N);
  const im = new Float64Array(2 * N);
  const x = new Float64Array(N);
  for (let v = 0; v < ventanasDe(onda.length); v++) {
    for (let n = 0; n < 2 * N; n++) {
      const muestra = (onda[(v - 1) * N + n] ?? 0) * ventana[n]!;
      const giro = (-Math.PI * n) / (2 * N);
      re[n] = muestra * Math.cos(giro);
      im[n] = muestra * Math.sin(giro);
    }
    fourier(re, im);
    for (let k = 0; k < N; k++) {
      const giro = (-Math.PI * CORRIDO * (k + 0.5)) / N;
      x[k] = re[k]! * Math.cos(giro) - im[k]! * Math.sin(giro);
    }
    const escalones = Array.from({ length: CUANTAS }, (_, z) => {
      const [desde, hasta] = [ZONAS[z]!, ZONAS[z + 1]!];
      let fuerza = 0;
      for (let k = desde; k < hasta; k++) fuerza += x[k]! ** 2 / (hasta - desde);
      if (fuerza < PISO) return NADA;
      const error = Math.max(fuerza * 10 ** (-margen(z) / 10), PISO / 8);
      return Math.min(Math.max(Math.round(4 * Math.log2(Math.sqrt(12 * error) / 1e-4)), 1), ESCALONES - 1);
    });
    modelo.ventana(escribe, escalones, (k, escalon) => {
      const cuantos = Math.abs(x[k]!) / paso(escalon);
      return Math.sign(x[k]!) * Math.floor(cuantos + 0.42);
    });
  }
  return escribe.terminar();
}

export function descomprimir(bytes: Uint8Array, muestras: number): Numeros {
  const lee = lector(bytes);
  const modelo = crearModelo();
  const onda = new Float32Array(muestras);
  const re = new Float64Array(2 * N);
  const im = new Float64Array(2 * N);
  for (let v = 0; v < ventanasDe(muestras); v++) {
    re.fill(0);
    im.fill(0);
    modelo.ventana(lee, null, (k, escalon, leido) => {
      const valor = leido && Math.sign(leido) * (Math.abs(leido) - 0.04) * paso(escalon);
      const giro = (-Math.PI * CORRIDO * k) / N;
      re[k] = valor * Math.cos(giro);
      im[k] = valor * Math.sin(giro);
      return leido;
    });
    fourier(re, im);
    for (let n = 0; n < 2 * N; n++) {
      const donde = (v - 1) * N + n;
      if (donde < 0 || donde >= muestras) continue;
      const giro = (-Math.PI * (n + CORRIDO)) / (2 * N);
      onda[donde]! += (2 / N) * ventana[n]! * (re[n]! * Math.cos(giro) - im[n]! * Math.sin(giro));
    }
  }
  return onda;
}

const ventanasDe = (muestras: number) => Math.ceil(muestras / N) + 1;

// ---------- Qué se escribe, y qué se espera que venga

// Lee y escribe con la misma lista de pasos, así no se pueden desacomodar. Cuando lee, lo que recibe no importa.
interface Cinta {
  // Un sí o un no, con la chance que tuvo hasta ahora en ese lugar.
  bit(chances: Uint16Array, lugar: number, valor: number): number;
  // Uno que puede ser cualquiera de los dos.
  parejo(valor: number): number;
}

const MITAD = 1024;
const chances = (cuantas: number) => new Uint16Array(cuantas).fill(MITAD);
const HASTA = 14;
const VECINDARIOS = 12;

function crearModelo() {
  const deEscalon = chances(3 * 40);
  const deValor = chances(VECINDARIOS * (HASTA + 1));
  let antes = new Int32Array(N + 2);
  let escalonesDeAntes = new Array<number>(CUANTAS).fill(NADA);

  const escribirEscalon = (cinta: Cinta, valor: number, anterior: number, vecino: number) => {
    // Casi siempre se parece al de la ventana anterior y al de la zona de al lado.
    const espero = anterior === NADA ? vecino : vecino === NADA ? anterior : Math.round((2 * anterior + vecino) / 3);
    const caso = anterior === NADA ? 0 : vecino === NADA ? 1 : 2;
    const lugar = caso * 40;
    if (cinta.bit(deEscalon, lugar, valor === NADA ? 1 : 0)) return NADA;
    const falta = valor - espero;
    if (cinta.bit(deEscalon, lugar + 1, falta === 0 ? 1 : 0)) return espero;
    const baja = cinta.bit(deEscalon, lugar + 2, falta < 0 ? 1 : 0);
    let cuanto = 1;
    while (cuanto < ESCALONES && !cinta.bit(deEscalon, lugar + 3 + Math.min(cuanto, 30), cuanto === Math.abs(falta) ? 1 : 0)) cuanto++;
    return espero + (baja ? -cuanto : cuanto);
  };

  const escribirValor = (cinta: Cinta, valor: number, vecindario: number) => {
    const lugar = vecindario * (HASTA + 1);
    const grande = Math.abs(valor);
    let cuanto = 0;
    while (cuanto < HASTA && cinta.bit(deValor, lugar + cuanto, grande > cuanto ? 1 : 0)) cuanto++;
    if (cuanto === HASTA) {
      // Los raros: cuántas cifras tiene lo que falta, y después las cifras.
      const falta = grande - HASTA + 1;
      let cifras = 1;
      while (cinta.parejo(falta >> cifras ? 1 : 0)) cifras++;
      let leido = 1;
      for (let c = cifras - 2; c >= 0; c--) leido = leido * 2 + cinta.parejo((falta >> c) & 1);
      cuanto = leido + HASTA - 1;
    }
    return cuanto && cinta.parejo(valor < 0 ? 1 : 0) ? -cuanto : cuanto;
  };

  return {
    ventana(cinta: Cinta, escalones: readonly number[] | null, valorDe: (k: number, escalon: number, leido: number) => number) {
      const ahora = new Int32Array(N + 2);
      const deAhora: number[] = [];
      for (let z = 0; z < CUANTAS; z++) {
        const escalon = escribirEscalon(cinta, escalones?.[z] ?? NADA, escalonesDeAntes[z]!, deAhora[z - 1] ?? NADA);
        deAhora.push(escalon);
        if (escalon === NADA) continue;
        for (let k = ZONAS[z]!; k < ZONAS[z + 1]!; k++) {
          const cerca = 2 * Math.abs(ahora[k - 1] ?? 0) + Math.abs(ahora[k - 2] ?? 0) + Math.abs(antes[k - 1] ?? 0) + 2 * Math.abs(antes[k]!) + Math.abs(antes[k + 1]!);
          const vecindario = cerca < 6 ? cerca : Math.min(VECINDARIOS - 1, 6 + Math.floor(Math.log2(cerca / 6) * 2));
          if (escalones) ahora[k] = escribirValor(cinta, valorDe(k, escalon, 0), vecindario);
          else ahora[k] = valorDe(k, escalon, escribirValor(cinta, 0, vecindario));
        }
      }
      antes = ahora;
      escalonesDeAntes = deAhora;
    },
  };
}

// ---------- Los bits
// Codificación por rangos, como la de LZMA: lo que se espera ocupa menos de un bit y lo raro, más.

const TOPE = 2 ** 24;
const APRENDE = 5;

function escritor(): Cinta & { terminar(): Uint8Array<ArrayBuffer> } {
  const bytes: number[] = [];
  let bajo = 0;
  let rango = 0xffffffff;
  let guardado = 0;
  let pendientes = 0;
  let primero = true;
  const sacar = () => {
    if (bajo < 0xff000000 || bajo > 0xffffffff) {
      const lleva = bajo > 0xffffffff ? 1 : 0;
      if (!primero) bytes.push((guardado + lleva) & 255);
      for (; pendientes; pendientes--) bytes.push((255 + lleva) & 255);
      guardado = Math.floor(bajo / TOPE) & 255;
      primero = false;
    } else pendientes++;
    bajo = (bajo % TOPE) * 256;
  };
  const correr = () => {
    while (rango < TOPE) {
      rango = (rango * 256) >>> 0;
      sacar();
    }
  };
  return {
    bit(lista, lugar, valor) {
      const corte = (rango >>> 11) * lista[lugar]!;
      if (valor) {
        bajo += corte;
        rango = (rango - corte) >>> 0;
        lista[lugar]! -= lista[lugar]! >> APRENDE;
      } else {
        rango = corte;
        lista[lugar]! += (2048 - lista[lugar]!) >> APRENDE;
      }
      correr();
      return valor;
    },
    parejo(valor) {
      rango >>>= 1;
      if (valor) bajo += rango;
      correr();
      return valor;
    },
    terminar() {
      for (let i = 0; i < 5; i++) sacar();
      return Uint8Array.from(bytes);
    },
  };
}

function lector(bytes: Uint8Array): Cinta {
  let lugar = 0;
  let rango = 0xffffffff;
  let codigo = 0;
  const uno = () => bytes[lugar++] ?? 0;
  for (let i = 0; i < 4; i++) codigo = ((codigo << 8) | uno()) >>> 0;
  const correr = () => {
    while (rango < TOPE) {
      rango = (rango * 256) >>> 0;
      codigo = ((codigo << 8) | uno()) >>> 0;
    }
  };
  return {
    bit(lista, donde) {
      const corte = (rango >>> 11) * lista[donde]!;
      let valor = 0;
      if (codigo < corte) {
        rango = corte;
        lista[donde]! += (2048 - lista[donde]!) >> APRENDE;
      } else {
        codigo -= corte;
        rango = (rango - corte) >>> 0;
        lista[donde]! -= lista[donde]! >> APRENDE;
        valor = 1;
      }
      correr();
      return valor;
    },
    parejo() {
      rango >>>= 1;
      const valor = codigo >= rango ? 1 : 0;
      if (valor) codigo -= rango;
      correr();
      return valor;
    },
  };
}
