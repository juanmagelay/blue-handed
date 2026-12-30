import type { Idioma } from "../src/red/tipos";
import type { Oido } from "./oido";

// Hace de Whisper mientras se desarrolla, si no hay uno de verdad: no escucha nada ni gasta cupo. No llega a la versión publicada.
// Dice que es una prueba, para que nadie crea que entendió mal.
const PRUEBA: Record<Idioma, string> = {
  es: "Prueba: tu voz llegó, pero acá todavía no se pasa a texto.",
  en: "Test: your voice got here, but it isn't turned into text yet.",
};
export const oidoSimulado: Oido = async (_audio, idioma) => ({ text: PRUEBA[idioma], usage: { neurons: 0 } });
