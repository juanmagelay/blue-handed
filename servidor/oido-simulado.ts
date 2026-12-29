import type { Oido } from "./oido";

// Hace de Whisper mientras se desarrolla, si no hay uno de verdad: no escucha nada ni gasta cupo. No llega a la versión publicada.
// Dice que es una prueba, para que nadie crea que entendió mal.
export const oidoSimulado: Oido = async () => ({ text: "Prueba: tu voz llegó, pero acá todavía no se pasa a texto.", usage: { neurons: 0 } });
