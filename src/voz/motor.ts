// El motor de la voz: recibe sonidos y devuelve una onda. Corre en la computadora de quien juega: el texto no sale de ahí.
//
// Adaptado de tiny-voca (Muhammed Nazeem), Alpa (77ethers) y alpa-es (Francisco Carlos Erra), licencia Apache 2.0,
// ver public/voces/LICENCIAS.txt. Cambios: pasado a TypeScript, y la talla y el temblor de cada personaje.

import { convolucion, gelu, lineal, normalizar, pensar, sumar, type Bloque, type Capa, type Numeros, type Pila } from "./cuentas";
import { ES_PAUSA, ES_VOCAL, GRUPOS, type Fonemas } from "./fonemas";
import { sonar, type Medidas } from "./garganta";

export interface Configuracion extends Medidas {
  f0_min: number;
  f0_max: number;
  speakers: readonly string[];
  channels: number;
  heads: number;
  encoder_layers: number;
  prosody_layers: number;
  acoustic_layers: number;
  max_tokens: number;
  max_frames: number;
  pitch_reference_hz: number;
}

export interface Tabla {
  forma: readonly number[];
  datos: Numeros;
}

export interface Manera {
  // Una de las dos voces: la mujer o el varón.
  voz: string;
  // Más de 1 es más rápido.
  velocidad: number;
  // Cuánto sube o baja el tono, en semitonos.
  tono: number;
  // Cuánto se mueve el tono al hablar: 0 es un robot, 1 es lo normal.
  entonacion: number;
  // Más de 1 es una garganta más chica.
  talla: number;
  // Cuánto le tiembla la voz, en semitonos.
  temblor: number;
}

export interface Dicho {
  onda: Numeros;
  tono: Numeros;
  // Cuántos cuadros dura cada sonido.
  duran: Int32Array;
}

const entre = (x: number, minimo: number, maximo: number) => Math.min(Math.max(x, minimo), maximo);
const redondear = (x: number) => {
  const abajo = Math.floor(x);
  const resto = x - abajo;
  return resto > 0.5 || (resto === 0.5 && abajo % 2) ? abajo + 1 : abajo;
};
// En cuadros de una centésima de segundo, más o menos.
const BORDE = 45;
const SEMITONO = Math.LN2 / 12;

export interface Motor {
  decir(fonemas: Fonemas, manera: Manera, azar?: Azar): Dicho;
}

export function crearMotor(c: Configuracion, tablas: ReadonlyMap<string, Tabla>): Motor {
  const tabla = (nombre: string): Tabla => {
    const una = tablas.get(nombre);
    if (!una) throw new Error(`Falta la tabla ${nombre}.`);
    return una;
  };
  const capa = (nombre: string): Capa => {
    const { forma, datos } = tabla(`${nombre}.weight`);
    return { peso: datos, suma: tabla(`${nombre}.bias`).datos, forma };
  };
  const pila = (nombre: string, capas: number): Pila => ({
    norma: capa(`${nombre}.norm`),
    bloques: Array.from({ length: capas }, (_, i): Bloque => {
      const de = (parte: string) => capa(`${nombre}.blocks.${i}.${parte}`);
      return {
        norma1: de("norm1"),
        qkv: de("attention.qkv"),
        sale: de("attention.out"),
        norma2: de("norm2"),
        cerca: de("depthwise"),
        abre: de("expand"),
        cierra: de("project"),
      };
    }),
  });

  const decir = ({ ids, acentos }: Fonemas, manera: Manera, azar: Azar = ruido): Dicho => {
    const ancho = c.channels;
    const cuantos = ids.length;
    const voz = c.speakers.indexOf(manera.voz);
    if (voz < 0 || cuantos < 1 || cuantos > c.max_tokens) throw new Error("No se puede decir.");

    const de = (tabla: Numeros, fila: number, i: number) => tabla[fila * ancho + i]!;
    const [sonidos, acentuadas, voces] = ["tokens", "syllable_weight", "voices"].map((n) => tabla(`${n}.weight`).datos) as [Numeros, Numeros, Numeros];
    let x: Numeros = new Float32Array(cuantos * ancho);
    for (let n = 0; n < cuantos; n++) {
      for (let i = 0; i < ancho; i++) x[n * ancho + i] = de(sonidos, ids[n]!, i) + de(acentuadas, acentos[n]!, i) + de(voces, voz, i);
    }
    const texto = pensar(x, cuantos, pila("encoder", c.encoder_layers), c.heads);

    // Cuánto dura cada sonido. Las pausas pueden no estar.
    x = normalizar(gelu(convolucion(texto, cuantos, capa("duration.conv1"))), cuantos, capa("duration.norm1"));
    x = lineal(normalizar(gelu(convolucion(x, cuantos, capa("duration.conv2"))), cuantos, capa("duration.norm2")), cuantos, capa("duration.out"));
    const duran = new Int32Array(cuantos);
    let cuadros = 0;
    for (let n = 0; n < cuantos; n++) {
      const largo = Math.fround(Math.expm1(entre(x[2 * n]!, 0, Math.log1p(400))));
      const esta = !ES_PAUSA[ids[n]!] || x[2 * n + 1]! > 0;
      duran[n] = esta ? Math.max(redondear(largo / manera.velocidad), 1) : 0;
      // La red deja uno o dos segundos callados en cada punta. Con un poco alcanza, y tarda menos.
      if (n === 0 || n >= cuantos - 2) duran[n] = Math.min(duran[n]!, ES_PAUSA[ids[n]!] ? BORDE : Infinity);
      cuadros += duran[n]!;
    }
    if (cuadros < 1 || cuadros > c.max_frames) throw new Error("Es demasiado largo.");

    const dueno = new Int32Array(cuadros);
    const lugar = new Float32Array(cuadros * 3);
    for (let n = 0, t = 0; n < cuantos; n++) {
      for (let k = 0; k < duran[n]!; k++, t++) {
        dueno[t] = n;
        const parte = (k + 0.5) / duran[n]!;
        lugar.set([parte, 1 - parte, Math.log1p(duran[n]!) / 4], 3 * t);
      }
    }
    x = lineal(lugar, cuadros, capa("frame_position"));
    const vozPorCuadro = tabla("frame_voices.weight").datos;
    for (let t = 0; t < cuadros; t++) {
      for (let i = 0; i < ancho; i++) x[t * ancho + i]! += de(texto, dueno[t]!, i) + de(vozPorCuadro, voz, i);
    }

    // La melodía: tono, si vibran las cuerdas vocales y con cuánta fuerza.
    const melodia = pensar(x, cuadros, pila("prosody_stack", c.prosody_layers), c.heads);
    const prosodia = lineal(melodia, cuadros, capa("prosody_head"));
    const sonido = Array.from(dueno, (n) => ids[n]!);
    const vibra = sonido.map((id, t) => prosodia[3 * t + 1]! > 0 || ES_VOCAL[id]!);
    const curva = emparejar(Float64Array.from({ length: cuadros }, (_, t) => prosodia[3 * t]!));
    let suma = 0;
    let conVoz = 0;
    curva.forEach((tono, t) => {
      if (!vibra[t]) return;
      suma += tono;
      conVoz++;
    });
    const medio = suma / Math.max(conVoz, 1);
    const tiembla = manera.temblor ? temblor(cuadros, c.sample_rate / c.hop, manera.temblor * SEMITONO, azar) : null;
    const pedido = new Float32Array(cuadros * 3);
    const tono = new Float32Array(cuadros);
    for (let t = 0; t < cuadros; t++) {
      const altura = medio + (curva[t]! - medio) * manera.entonacion;
      pedido.set([entre(altura, -2, 1.5), vibra[t] ? 1 : 0, entre(prosodia[3 * t + 2]!, -4.5, 3)], 3 * t);
      const corrido = altura + manera.tono * SEMITONO + (tiembla?.[t] ?? 0);
      tono[t] = entre(c.pitch_reference_hz * Math.exp(corrido), c.f0_min, c.f0_max);
    }

    const acustica = pensar(sumar(lineal(pedido, cuadros, capa("prosody_projection")), melodia), cuadros, pila("acoustic_stack", c.acoustic_layers), c.heads);
    const onda = sonar({
      medidas: c,
      cuadros,
      tono,
      vibra,
      grupo: sonido.map((id) => GRUPOS[id]!),
      vocal: sonido.map((id) => ES_VOCAL[id]!),
      pulsos: lineal(acustica, cuadros, capa("vocoder.harmonic")),
      soplo: lineal(acustica, cuadros, capa("vocoder.noise")),
      talla: manera.talla,
      azar,
    });
    return { onda, tono, duran };
  };
  return { decir };
}

// El tono que imagina la red parpadea más que una voz: se promedia cada cuadro con los tres de cada lado.
function emparejar(curva: Float64Array): Float64Array {
  const pesos = [1, 2, 3, 4, 3, 2, 1];
  return curva.map((_, t) => pesos.reduce((suma, peso, k) => suma + peso * curva[entre(t + k - 3, 0, curva.length - 1)]!, 0) / 16);
}

// Una voz que tiembla: una vibración de cinco veces por segundo que no es pareja, con un poco de azar.
function temblor(cuadros: number, porSegundo: number, cuanto: number, azar: Azar): Float64Array {
  const suelto = azar(cuadros + 16, 2);
  let fase = 0;
  return Float64Array.from({ length: cuadros }, (_, t) => {
    let lento = 0;
    for (let k = 0; k < 17; k++) lento += suelto[t + k] ?? 0;
    lento /= Math.sqrt(17);
    fase += (2 * Math.PI * (5.2 + lento)) / porSegundo;
    return cuanto * (Math.sin(fase) * (0.8 + 0.4 * lento) + 0.4 * lento);
  });
}

export type Azar = (cuantos: number, serie: number) => Numeros;

// Ruido parejo que siempre sale igual, así una frase suena igual todas las veces.
export const ruido: Azar = (cuantos, serie) => {
  let estado = (serie * 7919 + 0x9e3779b9) >>> 0;
  const suelto = () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let z = Math.imul(estado ^ (estado >>> 15), estado | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
  const sale = new Float32Array(cuantos);
  for (let i = 0; i < cuantos; i += 2) {
    const radio = Math.sqrt(-2 * Math.log(1 - suelto()));
    const angulo = 2 * Math.PI * suelto();
    sale[i] = radio * Math.cos(angulo);
    if (i + 1 < cuantos) sale[i + 1] = radio * Math.sin(angulo);
  }
  return sale;
};
