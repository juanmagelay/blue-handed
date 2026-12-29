import type { IdSugerida } from "../../reglas/sugeridas";

// Lo que dice Juli y cómo reacciona Norma. La pregunta siguiente la agrega el juego.
// Sin reacción, Norma contesta con una de sus frases fijas.
export const sugeridas: Record<IdSugerida, { juli: string; norma?: string }> = {
  inicio_yo_no_fui: { juli: "Yo no fui.", norma: "Eso dicen todos los que se sientan en esa silla." },
  inicio_manos_en_mi_hoja: {
    juli: "Tenía las dos manos en mi hoja cuando se volcó.",
    norma: "Qué casualidad, las dos ocupadas.",
  },
  inicio_fue_bruno: { juli: "Fue Bruno." },
  manos_lavarme: { juli: "¿Puedo lavarme las manos?", norma: "Después. Esas manos son evidencia." },
  manos_frenar: {
    juli: "Me manché porque quise frenar el acrílico.",
    norma: "Bien, intentaste salvar el trabajo, igualmente se arruinó.",
  },
  manos_siempre_tira: { juli: "Bruno siempre tira todo." },
  huellas_por_los_bordes: {
    juli: "La levanté por los bordes para salvarla.",
    norma: "Hay dedos azules en la hoja, es cierto.",
  },
  huellas_la_arruino_el: { juli: "Nada. La arruinó él solo." },
  huellas_no_se: { juli: "No sé.", norma: "«No sé» es poco para una mancha tan grande." },
  pelea_no_discutimos: { juli: "Nosotros no discutimos.", norma: "Qué raro. La seño los escuchó." },
  pelea_mi_mama: {
    juli: "¿Va a llamar a mi mamá?",
    norma: "Depende de lo que me cuentes. Tu libreta sigue cerrada.",
  },
  pelea_arreglados: {
    juli: "Discutimos, pero ya nos habíamos arreglado.",
    norma: "Por fin alguien lo admite.",
  },
  ultimo_ya_dije_todo: { juli: "Ya le dije todo.", norma: "Todo es mucho decir." },
  ultimo_seguro_fue_el: { juli: "Seguro que fue él." },
  ultimo_no_vi: { juli: "No vi cómo se volcó.", norma: "Poco conveniente, y bastante honesto." },
  confirmar_si: { juli: "Sí, estoy segura." },
  confirmar_no: { juli: "No. No lo vi.", norma: "Entonces no lo digas." },
  confirmar_me_lo_contaron: { juli: "Me lo contó una compañera." },
  ultima_fue_bruno: { juli: "Fue Bruno." },
  ultima_fui_yo: { juli: "Fui yo." },
  ultima_fui_yo_escribalo: { juli: "Fui yo. Escríbalo en mi libreta." },
  ultima_no_vi_quien: { juli: "No vi quién fue. Yo tenía las manos en mi hoja." },
};
