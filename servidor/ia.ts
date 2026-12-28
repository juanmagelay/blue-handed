import type { Tema } from "../src/reglas/tipos";

export interface Mensaje {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface TurnoDeNorma {
  // Todo lo que lee el modelo.
  mensajes: Mensaje[];
  // Lo último que dijo Juli, sin instrucciones.
  mensaje: string;
  // Lo que Norma todavía puede preguntar, en orden.
  temas: Tema[];
}

// Devuelve el texto del modelo tal como vino. Quien la llama lo valida.
export type IA = (turno: TurnoDeNorma) => Promise<string>;

export class SinCupo extends Error {}
