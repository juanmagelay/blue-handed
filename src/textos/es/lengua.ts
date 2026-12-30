import type { Lengua } from "../tipos";

// Lo que cambia según cómo se escribe en español.
export const lengua: Lengua = {
  idioma: "es",
  // La pregunta puede ser solo una parte de la oración: "Entonces, ¿quién fue?".
  preguntasDe: (texto) => texto.match(/¿[^¿?]*\?/g) ?? [],
  comillas: ["«", "»"],
  // En el juego se escribe siempre así.
  mayusculas: (texto) => texto.replace(/\bdirectora\b/g, "Directora"),
};
