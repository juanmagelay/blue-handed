// Los ruidos sueltos del juego. Cómo suena cada uno está en la interfaz. La música y los murmullos van aparte.
export type Ruido =
  // Cuando alguien habla: sílabas sin palabras, como en los juegos viejos.
  | "voz_juli"
  | "voz_bruno"
  | "voz_norma"
  | "voz_sofi"
  | "voz_seno"
  // En el aula.
  | "papel"
  | "golpe"
  | "chorro"
  | "palma"
  | "grito"
  | "llora"
  // En la dirección.
  | "puerta"
  | "paso"
  | "vidrio"
  | "sollozo"
  | "destapa"
  | "tapa"
  | "mano"
  | "timbre"
  | "tic"
  | "tac"
  | "hoja"
  | "trazo"
  // Lo que hace quien juega, y cómo le va.
  | "pasa"
  | "elige"
  | "sube"
  | "baja";

// Un ruido y cuándo se oye, en segundos.
export interface Suena {
  cuando: number;
  ruido: Ruido;
}

export const pasos = (desde: number, cuantos: number): Suena[] =>
  Array.from({ length: cuantos }, (_, i) => ({ cuando: desde + i * 0.28, ruido: "paso" }));
