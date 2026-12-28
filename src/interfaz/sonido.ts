import type { Ruido } from "../cinematica/planos";

export interface Sonido {
  sonar(ruido: Ruido): void;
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

  // Una nota que va de un tono a otro y se apaga.
  const nota = (onda: OscillatorType, desde: number, hasta: number, dura: number, volumen: number, brillo = 2400) => {
    const ahora = contexto.currentTime;
    const oscilador = new OscillatorNode(contexto, { type: onda, frequency: desde });
    oscilador.frequency.exponentialRampToValueAtTime(hasta, ahora + dura);
    const filtro = new BiquadFilterNode(contexto, { type: "lowpass", frequency: brillo });
    const salida = new GainNode(contexto, { gain: 0 });
    salida.gain.linearRampToValueAtTime(volumen, ahora + 0.012);
    salida.gain.exponentialRampToValueAtTime(0.0001, ahora + dura);
    oscilador.connect(filtro).connect(salida).connect(contexto.destination);
    oscilador.start(ahora);
    oscilador.stop(ahora + dura);
  };

  // Un chasquido corto.
  const chasquido = (dura: number, volumen: number, brillo: number) => {
    const muestras = new AudioBuffer({ length: Math.ceil(contexto.sampleRate * dura), sampleRate: contexto.sampleRate });
    const datos = muestras.getChannelData(0);
    for (let i = 0; i < datos.length; i++) datos[i] = (Math.random() * 2 - 1) * (1 - i / datos.length) ** 3;
    new AudioBufferSourceNode(contexto, { buffer: muestras })
      .connect(new BiquadFilterNode(contexto, { type: "lowpass", frequency: brillo }))
      .connect(new GainNode(contexto, { gain: volumen }))
      .connect(contexto.destination);
  };

  // Las voces son sílabas sin palabras, como en los juegos viejos.
  const silaba = (tono: number) => {
    const hacia = tono * (0.8 + Math.random() * 0.5);
    nota("square", tono * (0.95 + Math.random() * 0.2), hacia, 0.15, 0.05, 1500);
  };

  const RUIDOS: Record<Ruido, () => void> = {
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
  };

  return {
    sonar: (ruido) => RUIDOS[ruido](),
    apagar: () => void contexto.close(),
  };
}
