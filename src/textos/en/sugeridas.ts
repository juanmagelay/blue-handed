import type { IdSugerida } from "../../reglas/sugeridas";

export const sugeridas: Record<IdSugerida, { juli: string; norma?: string }> = {
  inicio_yo_no_fui: { juli: "It wasn't me.", norma: "That's what everyone who sits in that chair says." },
  inicio_manos_en_mi_hoja: {
    juli: "I had both hands on my paper when it spilled.",
    norma: "How convenient, both of them busy.",
  },
  inicio_fue_bruno: { juli: "It was Bruno." },
  manos_lavarme: { juli: "Can I wash my hands?", norma: "Later. Those hands are evidence." },
  manos_frenar: {
    juli: "They got blue because I tried to stop the paint.",
    norma: "Good, you tried to save the project. It got ruined anyway.",
  },
  manos_siempre_tira: { juli: "Bruno always knocks everything over." },
  huellas_por_los_bordes: {
    juli: "I lifted it by the edges to save it.",
    norma: "There are blue fingers on that paper, it's true.",
  },
  huellas_la_arruino_el: { juli: "Nothing. He ruined it all by himself." },
  huellas_no_se: { juli: "I don't know.", norma: "“I don't know” is not much for such a big stain." },
  pelea_no_discutimos: { juli: "We didn't argue.", norma: "That's odd. Miss Carla heard you." },
  pelea_mi_mama: {
    juli: "Are you going to call my mom?",
    norma: "That depends on what you tell me. Your notebook is still closed.",
  },
  pelea_arreglados: {
    juli: "We argued, but we had already made up.",
    norma: "Finally, someone admits it.",
  },
  frasco_ya_dije_todo: { juli: "I already told you everything.", norma: "Everything is a big word." },
  frasco_seguro_fue_el: { juli: "I bet it was him." },
  frasco_no_vi: { juli: "I didn't see how it spilled.", norma: "Not very convenient, and quite honest." },
  confirmar_si: { juli: "Yes, I'm sure." },
  confirmar_no: { juli: "No. I didn't see it.", norma: "Then don't say it." },
  confirmar_me_lo_contaron: { juli: "A girl in my class told me." },
  ultima_fue_bruno: { juli: "It was Bruno." },
  ultima_fui_yo: { juli: "It was me." },
  ultima_fui_yo_escribalo: { juli: "It was me. Write it in my notebook." },
  ultima_no_vi_quien: { juli: "I didn't see who it was. I had my hands on my paper." },
};
