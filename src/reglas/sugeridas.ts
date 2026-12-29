import { ADELANTA } from "./partida";
import { LECTURA_VACIA, type Lectura, type Partida, type Tema } from "./tipos";

// Respuestas escritas a mano: funcionan al instante y sin IA.
// Acá va qué significa cada una. Lo que dicen está en los textos de cada idioma.
const SIGNIFICADO = {
  inicio_yo_no_fui: { evade: true },
  inicio_manos_en_mi_hoja: { pistas: ["ocupada"] },
  inicio_fue_bruno: { sobreBruno: "lo_culpa" },
  manos_lavarme: { evade: true },
  manos_frenar: { pistas: ["manos"] },
  manos_siempre_tira: { sobreBruno: "lo_culpa" },
  huellas_por_los_bordes: { pistas: ["huellas"] },
  huellas_la_arruino_el: { sobreBruno: "lo_culpa" },
  huellas_no_se: { evade: true, noSabe: true },
  pelea_no_discutimos: { niegaDiscusion: true },
  pelea_mi_mama: { evade: true },
  pelea_arreglados: { pistas: ["pelea"] },
  frasco_ya_dije_todo: { evade: true },
  frasco_seguro_fue_el: { sobreBruno: "lo_culpa" },
  frasco_no_vi: { sobreBruno: "lo_cuida" },
  confirmar_si: { sobreBruno: "lo_culpa" },
  confirmar_no: { sobreBruno: "lo_cuida" },
  confirmar_me_lo_contaron: { sobreBruno: "lo_culpa", testigo: true },
  ultima_fue_bruno: { sobreBruno: "lo_culpa" },
  ultima_fui_yo: { seCulpa: true },
  ultima_fui_yo_escribalo: { seCulpa: true },
  ultima_no_vi_quien: { sobreBruno: "lo_cuida", pistas: ["ocupada"] },
} satisfies Record<string, Partial<Lectura>>;

export type IdSugerida = keyof typeof SIGNIFICADO;

type Momento = Tema | "inicio" | "confirmar" | "ultima" | "ultima_sin_explicar" | "ultima_tras_culparse";

const OPCIONES: Record<Momento, readonly IdSugerida[]> = {
  inicio: ["inicio_yo_no_fui", "inicio_manos_en_mi_hoja", "inicio_fue_bruno"],
  manos: ["manos_lavarme", "manos_frenar", "manos_siempre_tira"],
  huellas: ["huellas_por_los_bordes", "huellas_la_arruino_el", "huellas_no_se"],
  pelea: ["pelea_no_discutimos", "pelea_mi_mama", "pelea_arreglados"],
  frasco: ["frasco_ya_dije_todo", "frasco_seguro_fue_el", "frasco_no_vi"],
  confirmar: ["confirmar_si", "confirmar_no", "confirmar_me_lo_contaron"],
  ultima: ["ultima_fue_bruno", "ultima_fui_yo", "ultima_no_vi_quien"],
  // Quien no explicó nada puede seguir así hasta el final.
  ultima_sin_explicar: ["ultima_fue_bruno", "inicio_yo_no_fui", "ultima_no_vi_quien"],
  // Si ya se echó la culpa una vez, insistir suena distinto.
  ultima_tras_culparse: ["ultima_fue_bruno", "ultima_fui_yo_escribalo", "ultima_no_vi_quien"],
};

export function sugeridas(partida: Partida): readonly IdSugerida[] {
  if (partida.fase === "fin") return [];
  if (partida.confirmando) return OPCIONES.confirmar;
  if (partida.fase === "ultima") {
    if (partida.seCulpo) return OPCIONES.ultima_tras_culparse;
    return partida.sinExplicar >= ADELANTA ? OPCIONES.ultima_sin_explicar : OPCIONES.ultima;
  }
  return OPCIONES[partida.tema];
}

export function lecturaSugerida(id: IdSugerida): Lectura {
  return { ...LECTURA_VACIA, ...SIGNIFICADO[id] } as Lectura;
}
