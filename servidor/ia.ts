import type { Idioma } from "../src/red/tipos";
import type { Tema } from "../src/reglas/tipos";

export interface Mensaje {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface TurnoDeNorma {
  // Todo lo que lee el modelo.
  mensajes: Mensaje[];
  // En qué idioma se juega.
  idioma: Idioma;
  // Lo último que dijo Juli, sin instrucciones.
  mensaje: string;
  // Lo que Norma todavía puede preguntar, en orden.
  temas: Tema[];
}

// Devuelve el texto del modelo tal como vino. Quien la llama lo valida.
// Avisa cuántos neurons gastó. Si no avisa, se cuenta lo que se había apartado.
export type IA = (turno: TurnoDeNorma, gastar: (neurons: number | null) => void) => Promise<string>;

export class SinCupo extends Error {}
