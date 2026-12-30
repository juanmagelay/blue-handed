import type { Idioma } from "../red/tipos";

// Los idiomas del juego, siempre en este orden. Cada nombre va escrito en su idioma, así lo encuentra quien no entiende el otro.
export const IDIOMAS: readonly { idioma: Idioma; lang: string; nombre: string }[] = [
  { idioma: "es", lang: "es-AR", nombre: "Español" },
  { idioma: "en", lang: "en-US", nombre: "English" },
];
