import type { Tema } from "../../reglas/tipos";

// Cómo se reconoce por qué pregunta Norma. Ante la duda, dice que no: el juego pone la pregunta escrita, que es la misma.

const PINTURA = "azul|manch|acr[ií]lico|pint";

export const preguntaPor: Record<Tema, (pregunta: string) => boolean> = {
  // Dónde estaban las manos es otra cosa.
  manos: (p) => (/manos|dedos/i.test(p) && new RegExp(PINTURA, "i").test(p) && !/d[oó]nde (?:ten|estab)|frasco/i.test(p)) || /te manchaste|se te (?:manch|peg)|est[aá]s (?:toda )?(?:azul|manchada)/i.test(p),
  huellas: (p) => /hoja|trabajo|dibujo/i.test(p) && /(?:hiciste|agarraste|tocaste|moviste|levantaste|hac[ií]as)/i.test(p),
  // Se contesta con un sí o un no, así que tiene que ser esa.
  pelea: (p) => /segur[oa].*no hiciste nada/i.test(p),
  // Preguntar quién fue, o cómo hizo ella para volcarlo, es otra cosa.
  frasco: (p) => /volc|cay[oó]|ca[ií]do|derram|frasco|acr[ií]lico/i.test(p) && !/manos|dedos|qui[eé]n|hiciste|volcaste|tiraste|derramaste/i.test(p),
};
