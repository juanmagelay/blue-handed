// Un audio sin parlantes: anota qué suena, cuándo y a qué volumen, con un reloj que se adelanta a mano.

// Como un navegador: un número que no es un número corta todo.
const numero = (...valores: (number | undefined)[]) => {
  for (const valor of valores) if (valor !== undefined && !Number.isFinite(valor)) throw new TypeError("No es un número.");
};

type Evento = { que: "pone" | "lleva" | "tiende"; valor: number; cuando: number; ritmo: number };

class Perilla {
  private eventos: Evento[] = [];
  constructor(public value: number) {}
  private sumar(que: Evento["que"], valor: number, cuando: number, ritmo = 0) {
    numero(valor, cuando, ritmo);
    if (cuando < reloj.ahora - 1e-6) throw new Error("Pide algo para un momento que ya pasó.");
    this.olvidar();
    this.eventos.push({ que, valor, cuando, ritmo });
    this.eventos.sort((a, b) => a.cuando - b.cuando);
  }
  setValueAtTime(valor: number, cuando: number) {
    this.sumar("pone", valor, cuando);
  }
  linearRampToValueAtTime(valor: number, cuando: number) {
    this.sumar("lleva", valor, cuando);
  }
  exponentialRampToValueAtTime(valor: number, cuando: number) {
    if (valor <= 0) throw new Error("Una curva exponencial no puede llegar a cero.");
    this.sumar("lleva", valor, cuando);
  }
  setTargetAtTime(valor: number, cuando: number, ritmo: number) {
    this.sumar("tiende", valor, cuando, ritmo);
  }
  cancelScheduledValues(desde: number) {
    numero(desde);
    this.eventos = this.eventos.filter(({ cuando }) => cuando < desde);
  }
  // Lo que ya pasó se resume en cuánto vale ahora y hacia dónde iba.
  private olvidar() {
    const pasados = this.eventos.filter(({ cuando }) => cuando <= reloj.ahora);
    if (pasados.length < 20) return;
    const ultimo = pasados.at(-1)!;
    const ahora: Evento = { que: "pone", valor: this.en(reloj.ahora), cuando: reloj.ahora, ritmo: 0 };
    this.eventos = [ahora, ...(ultimo.que === "tiende" ? [{ ...ultimo, cuando: reloj.ahora }] : []), ...this.eventos.slice(pasados.length)];
  }
  // Si lo último que se pidió es que se apague.
  get cortada() {
    const ultimo = this.eventos.at(-1);
    return ultimo?.que === "tiende" && ultimo.valor === 0;
  }
  // Cuánto vale en un momento.
  en(t: number): number {
    let valor = this.value;
    let antes = 0;
    let tiende: Evento | null = null;
    const hasta = (cuando: number) => {
      if (tiende) valor = tiende.valor + (valor - tiende.valor) * Math.exp(-(cuando - antes) / tiende.ritmo);
    };
    for (const evento of this.eventos) {
      if (evento.que === "lleva" && evento.cuando > t) return valor + ((evento.valor - valor) * (t - antes)) / (evento.cuando - antes);
      if (evento.cuando > t) break;
      hasta(evento.cuando);
      tiende = evento.que === "tiende" ? evento : null;
      if (!tiende) valor = evento.valor;
      antes = evento.cuando;
    }
    hasta(t);
    return valor;
  }
}

// Lo que llega al micrófono, de 0 a 1 como en una onda, y cuántos lo están midiendo.
export const enElMicrofono = { fuerza: 0, midiendo: 0 };

export const reloj = { ahora: 0, anda: false, contextos: 0 };
export let fuentes: Fuente[] = [];
const parlantes = {};

class Nodo {
  gain: Perilla;
  frequency = new Perilla(0);
  private sale: Nodo | object | null = null;
  constructor(_: unknown, opciones: { gain?: number; frequency?: number } = {}) {
    numero(opciones.gain, opciones.frequency);
    this.gain = new Perilla(opciones.gain ?? 1);
  }
  connect<T extends object>(otro: T): T {
    this.sale = otro;
    return otro;
  }
  // Si algo la cortó, acá o más adelante.
  get cortado(): boolean {
    return this.gain.cortada || (this.sale instanceof Nodo && this.sale.cortado);
  }
  // Cuánto llega a los parlantes.
  llega(t: number): number {
    if (this.sale === parlantes) return this.gain.en(t);
    return this.sale instanceof Nodo ? this.gain.en(t) * this.sale.llega(t) : 0;
  }
}

class Llegada extends Nodo {
  constructor(_: unknown, { mediaStream }: { mediaStream: unknown }) {
    super(_);
    if (!mediaStream) throw new TypeError("Falta el micrófono.");
    enElMicrofono.midiendo++;
  }
  disconnect() {
    enElMicrofono.midiendo--;
  }
}

class Mirador extends Nodo {
  fftSize = 1024;
  getFloatTimeDomainData = (onda: Float32Array) => void onda.fill(enElMicrofono.fuerza);
}

export class Fuente extends Nodo {
  desde = Infinity;
  hasta = Infinity;
  private termina: (() => void)[] = [];
  constructor(_: unknown, readonly opciones: { buffer?: { duration: number }; loop?: boolean } = {}) {
    super(_);
  }
  start(cuando: number, desde = 0, dura?: number) {
    numero(cuando, desde, dura);
    if (desde < 0) throw new RangeError("Empieza antes del principio.");
    if (this.desde !== Infinity) throw new Error("Ya había empezado.");
    if (cuando < reloj.ahora - 1e-6) throw new Error("Empieza en un momento que ya pasó.");
    this.desde = cuando;
    if (dura !== undefined) this.hasta = cuando + dura;
    else if (this.opciones.buffer && !this.opciones.loop) this.hasta = cuando + this.opciones.buffer.duration;
    fuentes.push(this);
  }
  stop(cuando: number) {
    numero(cuando);
    if (this.desde === Infinity) throw new Error("Todavía no empezó.");
    this.hasta = Math.min(this.hasta, cuando);
  }
  addEventListener(_: string, hacer: () => void) {
    this.termina.push(hacer);
  }
  terminar() {
    for (const hacer of this.termina) hacer();
  }
  // La música y los murmullos, a diferencia de los ruidos sueltos.
  get deFondo() {
    return this.termina.length > 0 || Boolean(this.opciones.loop);
  }
  seOye = (t: number) => (t >= this.desde && t < this.hasta ? this.llega(t) : 0);
}

class Lista {
  length: number;
  duration: number;
  numberOfChannels = 2;
  sampleRate: number;
  constructor({ length, sampleRate }: { length: number; sampleRate: number }) {
    this.length = length;
    this.sampleRate = sampleRate;
    this.duration = length / sampleRate;
  }
  copyToChannel() {}
  getChannelData = () => new Float32Array(this.length);
}

export function instalar(): void {
  Object.assign(globalThis, {
    AudioContext: class {
      sampleRate = 8000;
      destination = parlantes;
      constructor() {
        reloj.contextos++;
      }
      get currentTime() {
        return reloj.ahora;
      }
      get state() {
        return reloj.anda ? "running" : "suspended";
      }
      async resume() {
        reloj.anda = true;
      }
      async suspend() {
        reloj.anda = false;
      }
    },
    GainNode: Nodo,
    BiquadFilterNode: Nodo,
    OscillatorNode: Fuente,
    AudioBufferSourceNode: Fuente,
    AudioBuffer: Lista,
    MediaStreamAudioSourceNode: Llegada,
    AnalyserNode: Mirador,
    // Lee una grabación: el archivo de mentira dice cuántos segundos dura.
    OfflineAudioContext: class {
      decodeAudioData = async (archivo: ArrayBuffer) => new Lista({ length: archivo.byteLength * 100, sampleRate: 100 });
    },
  });
}

// Saca las que ya terminaron y les avisa.
export function limpiar(): void {
  const [siguen, terminaron] = [fuentes.filter(({ hasta }) => hasta > reloj.ahora), fuentes.filter(({ hasta }) => hasta <= reloj.ahora)];
  fuentes = siguen;
  for (const fuente of terminaron) fuente.terminar();
}

// Lo más fuerte que llega a los parlantes en un momento, sin contar lo que ya no se percibe.
export const loQueSeOye = (t: number) => Math.max(0, ...fuentes.map((fuente) => fuente.seOye(t)));
