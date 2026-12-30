import type { Idioma } from "../red/tipos";
import type * as es from "./es";

// Lo que depende de cómo se escribe un idioma.
export interface Lengua {
  idioma: Idioma;
  // Las preguntas que hay en un texto.
  preguntasDe(texto: string): string[];
  // Con qué se abre y se cierra una cita.
  comillas: readonly [string, string];
  // Le pone la mayúscula al cargo de Norma si la IA no la puso.
  mayusculas(texto: string): string;
}

// El español dice qué textos hay. Si al inglés le falta alguno, no compila.
export type Textos = Suelto<typeof es>;

// Las mismas piezas, sin que importe qué dice cada una.
type Suelto<T> = T extends string
  ? string
  : T extends (...datos: never) => unknown
    ? T
    : T extends Lengua
      ? Lengua
      : T extends object
        ? { readonly [clave in keyof T]: Suelto<T[clave]> }
        : T;
