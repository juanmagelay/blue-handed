import type { QuienHabla } from "./personajes";

// Un texto, oración por oración. Las voces y las páginas se cortan en los mismos lugares.
export const oraciones = (texto: string): string[] =>
  texto.match(/.+?(?:[.!?]+[»)]*(?=\s|$)|$)/g)?.map((oracion) => oracion.trim()).filter(Boolean) ?? [];

// Con qué nombre se guarda el audio de una oración. Si cambia el texto, deja de encontrarse.
export const claveDe = (quien: QuienHabla, oracion: string) => `${quien}: ${oracion}`;
