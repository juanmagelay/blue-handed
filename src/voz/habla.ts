import type { Numeros } from "./cuentas";

// Lo que cambia en la voz según el idioma. El motor es el mismo para todos.

// Grupos de sonidos: el motor cuida a cada uno de una manera.
export type Grupo = "pausa" | "abierto" | "golpe" | "siseo" | "aire";

// Los sonidos de un idioma, en el orden en que los conoce su voz.
export interface Sonidos {
  grupos: readonly Grupo[];
  esVocal: readonly boolean[];
  // Lo que se saltea si no hace falta: los bordes, los espacios y los signos.
  esPausa: readonly boolean[];
}

export interface Fonemas {
  // Qué sonido es, y qué acento lleva. Lo que quiere decir cada número depende de la voz.
  ids: number[];
  acentos: number[];
}

export interface Tabla {
  forma: readonly number[];
  datos: Numeros;
}

export interface Manera {
  // Una de las dos voces: la mujer o el varón.
  voz: string;
  // Más de 1 es más rápido.
  velocidad: number;
  // Cuánto sube o baja el tono, en semitonos.
  tono: number;
  // Cuánto se mueve el tono al hablar: 0 es un robot, 1 es lo normal.
  entonacion: number;
  // Más de 1 es una garganta más chica.
  talla: number;
  // Cuánto le tiembla la voz, en semitonos.
  temblor: number;
}

export type QuienHabla = "norma" | "juli" | "bruno" | "sofi" | "seno";
export type Maneras = Record<QuienHabla | "bruno_grita", Manera>;

export const maneraDe = (maneras: Maneras, quien: QuienHabla, oracion: string): Manera =>
  maneras[quien === "bruno" && oracion.includes("!") ? "bruno_grita" : quien];

export interface Habla {
  sonidos: Sonidos;
  maneras: Maneras;
  // La primera oración siempre tarda más. Se dice esta, que nadie oye.
  primera: string;
  // De texto a sonidos. Si para eso hace falta un diccionario, viene en otro archivo.
  pronunciar(tablas: ReadonlyMap<string, Tabla>, diccionario?: ArrayBuffer): Promise<(texto: string) => Fonemas>;
}

// Lo que baja la página en su idioma.
export interface Voces {
  // Lo que ya está escrito, dicho de antes.
  paquetes: Record<"llanto" | "pasillo" | "despacho" | "final", string>;
  // Lo que hace falta para decir algo nuevo: la voz y, si usa uno, el diccionario.
  archivos: readonly string[];
  // Quién lo dice, en segundo plano.
  locutora: () => Worker;
}
