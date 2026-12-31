import type { Tema } from "../../reglas/tipos";

// Cómo se reconoce por qué pregunta Norma. Ante la duda, dice que no: el juego pone la pregunta escrita, que es la misma.

export const preguntaPor: Record<Tema, (pregunta: string) => boolean> = {
  // Dónde estaban las manos es otra cosa.
  manos: (p) => (/\b(?:hands?|fingers?)\b/i.test(p) && /blue|paint|stain/i.test(p) && !/where were|\bjar\b/i.test(p)) || /are you (?:all )?(?:blue|stained|covered)/i.test(p),
  huellas: (p) => /\b(?:paper|project|drawing)\b/i.test(p) && /did you (?:\w+ )?(?:do|pick|lift|touch|move|handle|grab)|were you doing/i.test(p),
  // Se contesta con un sí o un no, así que tiene que ser esa.
  pelea: (p) => /are you sure.*(?:didn.?t do anything|did nothing)/i.test(p),
  // Preguntar quién fue, o cómo hizo ella para volcarlo, es otra cosa.
  frasco: (p) => /\b(?:tip|jar|paint|spil|f[ae]ll|knock)/i.test(p) && !/\b(?:hands?|fingers?|who)\b|did you/i.test(p),
};
