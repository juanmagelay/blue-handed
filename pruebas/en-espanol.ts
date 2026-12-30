import { hablarEn } from "../src/textos";
import * as es from "../src/textos/es";

// Los tests son del juego en español, salvo los que digan otra cosa.
hablarEn(es);

// Después de volver a cargar los módulos hay que elegirlo de nuevo.
export const enEspanol = async () => (await import("../src/textos")).hablarEn(es);
