import type { Ruido, Suena } from "../cinematica/ruidos";

// Los ruidos se arman en el momento, sin archivos. Si el navegador no puede, el juego sigue en silencio:
// todo lo que se oye también se ve o se lee.

export interface Sonido {
  sonar(ruido: Ruido): void;
  // Varios, cada uno en su momento.
  tocar(ruidos: readonly Suena[]): void;
  // Corta lo que esté sonando y lo que falte. Después se puede volver a usar.
  apagar(): void;
}

let contexto: AudioContext | null = null;
let salida: GainNode | null = null;
let ruidoBlanco: AudioBuffer | null = null;
let callado = false;

// El navegador deja sonar recién después de un toque, así que hay que llamarla en cada uno.
export function despertar(): void {
  try {
    contexto ??= new AudioContext();
  } catch {
    return;
  }
  if (!salida) {
    salida = new GainNode(contexto, { gain: callado ? 0 : 1 });
    salida.connect(contexto.destination);
  }
  if (contexto.state !== "running") void contexto.resume().catch(() => {});
}

export function callar(si: boolean): void {
  callado = si;
  if (salida) salida.gain.value = si ? 0 : 1;
}

// Cada parte del juego tiene el suyo, para poder cortar sus ruidos sin cortar los demás.
export function crearSonido(): Sonido {
  let canal: GainNode | null = null;

  const tocar = (ruidos: readonly Suena[]) => {
    if (!contexto || !salida) return;
    if (!canal) {
      canal = new GainNode(contexto, { gain: 1 });
      canal.connect(salida);
    }
    for (const { cuando, ruido } of ruidos) {
      RECETAS[ruido]({ contexto, hacia: canal, cuando: contexto.currentTime + cuando });
    }
  };

  return {
    tocar,
    sonar: (ruido) => tocar([{ cuando: 0, ruido }]),
    apagar() {
      if (!canal || !contexto) return;
      // Baja en un instante y no de golpe, que haría un chasquido.
      canal.gain.setTargetAtTime(0, contexto.currentTime, 0.02);
      canal = null;
    },
  };
}

// ---------- Cómo se arma cada uno

interface Lugar {
  contexto: AudioContext;
  hacia: AudioNode;
  cuando: number;
}

interface Nota {
  onda?: OscillatorType;
  // El tono con el que empieza y con el que termina.
  de: number;
  a?: number;
  dura: number;
  volumen: number;
  brillo?: number;
  espera?: number;
}

// Una nota que va de un tono a otro y se apaga.
function nota({ contexto, hacia, cuando }: Lugar, { onda = "triangle", de, a = de, dura, volumen, brillo = 2400, espera = 0 }: Nota) {
  const desde = cuando + espera;
  const oscilador = new OscillatorNode(contexto, { type: onda, frequency: de });
  oscilador.frequency.setValueAtTime(de, desde);
  oscilador.frequency.exponentialRampToValueAtTime(a, desde + dura);
  oscilador
    .connect(new BiquadFilterNode(contexto, { type: "lowpass", frequency: brillo }))
    .connect(volumenQue(contexto, desde, 0.012, dura, volumen))
    .connect(hacia);
  oscilador.start(desde);
  oscilador.stop(desde + dura);
}

interface Soplo {
  tipo?: BiquadFilterType;
  de: number;
  a?: number;
  fino?: number;
  dura: number;
  // Cuánto tarda en llegar al volumen más alto.
  sube?: number;
  volumen: number;
  espera?: number;
}

// Un ruido sin tono, como el de un papel o un golpe seco.
function soplo({ contexto, hacia, cuando }: Lugar, { tipo = "lowpass", de, a = de, fino = 0.7, dura, sube = 0.004, volumen, espera = 0 }: Soplo) {
  const desde = cuando + espera;
  if (!ruidoBlanco) {
    ruidoBlanco = new AudioBuffer({ length: contexto.sampleRate * 2, sampleRate: contexto.sampleRate });
    const datos = ruidoBlanco.getChannelData(0);
    for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;
  }
  const fuente = new AudioBufferSourceNode(contexto, { buffer: ruidoBlanco });
  const filtro = new BiquadFilterNode(contexto, { type: tipo, frequency: de, Q: fino });
  filtro.frequency.setValueAtTime(de, desde);
  filtro.frequency.exponentialRampToValueAtTime(a, desde + dura);
  fuente.connect(filtro).connect(volumenQue(contexto, desde, sube, dura, volumen)).connect(hacia);
  // Empieza en cualquier parte, así dos seguidos no suenan iguales.
  fuente.start(desde, Math.random(), dura);
}

function volumenQue(contexto: AudioContext, desde: number, sube: number, dura: number, volumen: number): GainNode {
  const nodo = new GainNode(contexto, { gain: 0 });
  nodo.gain.setValueAtTime(0, desde);
  nodo.gain.linearRampToValueAtTime(volumen, desde + sube);
  nodo.gain.exponentialRampToValueAtTime(0.0001, desde + dura);
  return nodo;
}

type Receta = (lugar: Lugar) => void;

// Una sílaba. Nunca sale dos veces igual.
const voz =
  (tono: number, brillo = 1500, volumen = 0.05): Receta =>
  (lugar) => {
    nota(lugar, {
      onda: "square",
      de: tono * (0.95 + Math.random() * 0.2),
      a: tono * (0.8 + Math.random() * 0.5),
      dura: 0.15,
      volumen,
      brillo,
    });
  };

// Varias notas seguidas, cada una un poco después que la anterior.
const melodia =
  (tonos: readonly number[], cada: number, dura: number, volumen: number, onda: OscillatorType, brillo: number): Receta =>
  (lugar) =>
    tonos.forEach((de, i) =>
      nota(lugar, { onda, de, dura: i === tonos.length - 1 ? dura * 3 : dura, volumen, brillo, espera: i * cada }),
    );

const reloj =
  (tono: number): Receta =>
  (lugar) => {
    soplo(lugar, { tipo: "bandpass", de: tono * 1.6, fino: 3, dura: 0.03, volumen: 0.3 });
    nota(lugar, { de: tono, dura: 0.03, volumen: 0.05, brillo: 5000 });
  };

const RECETAS: Record<Ruido, Receta> = {
  voz_juli: voz(330),
  voz_bruno: voz(250),
  voz_sofi: voz(380),
  voz_seno: voz(215, 1300),
  // Grave y seca.
  voz_norma: voz(165, 1100, 0.06),

  papel: (l) => soplo(l, { tipo: "bandpass", de: 2400, a: 3800, dura: 0.38, sube: 0.12, volumen: 0.14 }),
  golpe(l) {
    nota(l, { onda: "sine", de: 170, a: 55, dura: 0.28, volumen: 0.5 });
    nota(l, { de: 1900, a: 1500, dura: 0.09, volumen: 0.12, brillo: 6000 });
    soplo(l, { de: 1800, dura: 0.12, volumen: 0.35 });
  },
  chorro(l) {
    soplo(l, { de: 1100, a: 320, dura: 0.9, sube: 0.08, volumen: 0.22 });
    [420, 560, 380, 500].forEach((de, i) => nota(l, { onda: "sine", de, a: de * 1.5, dura: 0.09, volumen: 0.07, espera: 0.12 + i * 0.13 }));
  },
  palma(l) {
    nota(l, { onda: "sine", de: 130, a: 60, dura: 0.12, volumen: 0.28 });
    soplo(l, { de: 1400, dura: 0.08, volumen: 0.25 });
  },
  grito: (l) => nota(l, { onda: "sawtooth", de: 420, a: 720, dura: 0.7, volumen: 0.09, brillo: 1800 }),

  puerta(l) {
    // El picaporte y después las bisagras.
    soplo(l, { tipo: "bandpass", de: 1700, fino: 1.5, dura: 0.05, volumen: 0.4 });
    nota(l, { onda: "sawtooth", de: 190, a: 310, dura: 0.5, volumen: 0.035, brillo: 1300, espera: 0.1 });
    soplo(l, { de: 480, dura: 0.4, sube: 0.1, volumen: 0.1, espera: 0.08 });
  },
  paso(l) {
    nota(l, { onda: "sine", de: 95, a: 55, dura: 0.09, volumen: 0.24 });
    soplo(l, { de: 700, dura: 0.06, volumen: 0.16 });
  },
  vidrio(l) {
    nota(l, { de: 1250, a: 1000, dura: 0.08, volumen: 0.16, brillo: 5000 });
    nota(l, { onda: "sine", de: 2700, a: 2450, dura: 0.05, volumen: 0.06, brillo: 6000 });
    soplo(l, { de: 4500, dura: 0.03, volumen: 0.22 });
  },
  // Entrecortado y apagado, porque está del otro lado.
  sollozo(l) {
    nota(l, { de: 290, a: 430, dura: 0.17, volumen: 0.11, brillo: 900 });
    soplo(l, { de: 1100, dura: 0.16, sube: 0.05, volumen: 0.07 });
  },
  destapa(l) {
    soplo(l, { tipo: "bandpass", de: 3400, dura: 0.03, volumen: 0.35 });
    nota(l, { onda: "sine", de: 800, a: 1400, dura: 0.06, volumen: 0.12, brillo: 5000 });
  },
  tapa(l) {
    soplo(l, { tipo: "bandpass", de: 2300, dura: 0.03, volumen: 0.4 });
    nota(l, { onda: "sine", de: 720, a: 480, dura: 0.05, volumen: 0.12, brillo: 5000 });
  },
  mano(l) {
    nota(l, { onda: "sine", de: 110, a: 62, dura: 0.15, volumen: 0.32 });
    soplo(l, { de: 900, dura: 0.1, volumen: 0.18 });
  },
  // Una campana que golpea muchas veces por segundo.
  timbre(l) {
    for (let i = 0; i < 26; i++) {
      nota(l, { onda: "square", de: i % 2 ? 2350 : 1870, dura: 0.07, volumen: 0.03, brillo: 5000, espera: i * 0.06 });
    }
    nota(l, { de: 935, dura: 1.7, volumen: 0.07 });
  },
  tic: reloj(2100),
  tac: reloj(1650),
  hoja: (l) => soplo(l, { tipo: "bandpass", de: 1700, a: 4200, dura: 0.5, sube: 0.2, volumen: 0.18 }),
  trazo: (l) => soplo(l, { tipo: "bandpass", de: 2800, a: 3600, fino: 2, dura: 0.1, sube: 0.03, volumen: 0.14 }),

  pasa: (l) => nota(l, { de: 640, a: 700, dura: 0.05, volumen: 0.07, brillo: 3000 }),
  elige: melodia([523, 784], 0.06, 0.06, 0.05, "square", 2600),
  sube: melodia([587, 784, 988], 0.09, 0.1, 0.1, "triangle", 4000),
  baja: melodia([392, 330, 262], 0.11, 0.12, 0.13, "triangle", 2400),
  ganaste: melodia([523, 659, 784, 1047], 0.12, 0.16, 0.07, "square", 3000),
  perdiste: melodia([392, 370, 349, 294], 0.22, 0.26, 0.07, "square", 1300),
};
