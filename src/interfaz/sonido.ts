import type { Ruido } from "../cinematica/planos";

// Lo que se oye del otro lado de la puerta: el dedo de Bruno contra el vidrio, o su llanto.
export type RuidoDeBruno = "vidrio" | "sollozo";

export interface Sonido {
  // Si hace falta, dentro de unos segundos.
  sonar(ruido: Ruido | RuidoDeBruno, demora?: number): void;
  // Corta lo que esté sonando.
  apagar(): void;
}

// Los ruidos se arman en el momento, sin archivos. Si el navegador no puede, el juego sigue en silencio:
// todo lo que se oye también se ve.
export function crearSonido(): Sonido {
  let audio: AudioContext | null = null;
  try {
    audio = new AudioContext();
  } catch {
    // Sin sonido.
  }
  if (!audio) return { sonar() {}, apagar() {} };
  const contexto = audio;
  void contexto.resume();

  let empieza = 0;

  // Una nota que va de un tono a otro y se apaga.
  const nota = (onda: OscillatorType, desde: number, hasta: number, dura: number, volumen: number, brillo = 2400) => {
    const oscilador = new OscillatorNode(contexto, { type: onda, frequency: desde });
    oscilador.frequency.setValueAtTime(desde, empieza);
    oscilador.frequency.exponentialRampToValueAtTime(hasta, empieza + dura);
    const filtro = new BiquadFilterNode(contexto, { type: "lowpass", frequency: brillo });
    const salida = new GainNode(contexto, { gain: 0 });
    salida.gain.setValueAtTime(0, empieza);
    salida.gain.linearRampToValueAtTime(volumen, empieza + 0.012);
    salida.gain.exponentialRampToValueAtTime(0.0001, empieza + dura);
    oscilador.connect(filtro).connect(salida).connect(contexto.destination);
    oscilador.start(empieza);
    oscilador.stop(empieza + dura);
  };

  // Un chasquido corto.
  const chasquido = (dura: number, volumen: number, brillo: number) => {
    const muestras = new AudioBuffer({ length: Math.ceil(contexto.sampleRate * dura), sampleRate: contexto.sampleRate });
    const datos = muestras.getChannelData(0);
    for (let i = 0; i < datos.length; i++) datos[i] = (Math.random() * 2 - 1) * (1 - i / datos.length) ** 3;
    const fuente = new AudioBufferSourceNode(contexto, { buffer: muestras });
    fuente
      .connect(new BiquadFilterNode(contexto, { type: "lowpass", frequency: brillo }))
      .connect(new GainNode(contexto, { gain: volumen }))
      .connect(contexto.destination);
    fuente.start(empieza);
  };

  // Las voces son sílabas sin palabras, como en los juegos viejos.
  const silaba = (tono: number) => {
    const hacia = tono * (0.8 + Math.random() * 0.5);
    nota("square", tono * (0.95 + Math.random() * 0.2), hacia, 0.15, 0.05, 1500);
  };

  const RUIDOS: Record<Ruido | RuidoDeBruno, () => void> = {
    voz_juli: () => silaba(330),
    voz_bruno: () => silaba(250),
    golpe() {
      nota("sine", 170, 55, 0.28, 0.5);
      nota("triangle", 1900, 1500, 0.09, 0.12, 6000);
      chasquido(0.12, 0.35, 1800);
    },
    grito() {
      nota("sawtooth", 420, 720, 0.7, 0.09, 1800);
    },
    vidrio() {
      nota("triangle", 1250, 1000, 0.08, 0.16, 5000);
      nota("sine", 2700, 2450, 0.05, 0.06, 6000);
      chasquido(0.03, 0.22, 4500);
    },
    // Entrecortado y apagado, porque está del otro lado.
    sollozo() {
      nota("triangle", 290, 430, 0.17, 0.11, 900);
      chasquido(0.16, 0.05, 1100);
    },
  };

  return {
    sonar(ruido, demora = 0) {
      empieza = contexto.currentTime + demora;
      RUIDOS[ruido]();
    },
    apagar: () => void contexto.close(),
  };
}
