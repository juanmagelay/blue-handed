import type { Actitud, Escena, FraseNorma, Hecho, Tema } from "../../reglas/tipos";

// Reemplaza a la cinemática mientras no exista.
export const loQueViste =
  "Lo que viste: compartían una mesa chica y discutieron por el lugar. Se arreglaron, y Bruno corrió su hoja para que entrara la tuya. La apoyaste con las dos manos, oíste un golpe y el frasco ya estaba volcado. Frenaste la pintura con las manos y levantaste la hoja de Bruno por los bordes.";

export const pasillo: Record<Actitud, string> = {
  duda: "En el pasillo, Bruno llora y se mira las manos: «No sé cómo pasó. Yo estaba corriendo la hoja».",
  acusa: "En el pasillo, Bruno llora y te mira fijo: «¡Veinte minutos me llevó! ¡Mirá lo que me hiciste!».",
};

export const entrada =
  "Entrás al despacho. Sobre el escritorio hay dos libretas de comunicaciones, cerradas: la tuya, con tu nombre, y la de Bruno. Al lado, una lapicera tapada.";

export const apertura: readonly string[] = [
  "Es la primera vez que te veo acá, Juli. La seño los trajo directo del aula, así que nadie habló con nadie.",
  "Bruno está del otro lado de la puerta. Al que me cuente quién fue, lo mando al recreo.",
  "En esas libretas les escribo a los padres solo cuando hace falta. ¿Qué pasó?",
];

export const silueta: Record<Actitud, string> = {
  duda: "Detrás del vidrio, la silueta de Bruno baja la cabeza.",
  acusa: "Detrás del vidrio, la silueta de Bruno te señala.",
};

export const siluetaDespues: Record<Actitud, string> = {
  duda: "La silueta de Bruno sigue con la cabeza baja.",
  acusa: "La silueta de Bruno te sigue señalando.",
};

export const preguntas: Record<Tema, string> = {
  manos: "¿Y por qué tenés las manos azules?",
  huellas: "¿Qué hiciste con la hoja de Bruno?",
  pelea: "¿Cómo venían ustedes dos antes de esto?",
  ultimo: "¿Qué fue lo último que viste?",
};

export const frasesDeNorma: Record<FraseNorma, string> = {
  segura: "¿Estás segura de que fue Bruno?",
  ultima_pregunta: "Última pregunta. ¿Quién fue, Juli?",
  ultima_oportunidad: "Última oportunidad, Juli. ¿Qué pasó en esa mesa?",
  no_coincide: "Eso no coincide con nada de lo que me contaste. ¿Quién fue, Juli?",
  entonces_quien: "Entonces, ¿quién fue?",
  que_pase_bruno: "Que pase Bruno.",
  sin_insultos: "En este despacho no se insulta a nadie.",
  se_termino: "Se terminó el tiempo de explicaciones.",
};

export const escenas: Record<Exclude<Escena, "silueta">, string> = {
  destapa: "Norma destapa la lapicera.",
  tapa: "Norma vuelve a tapar la lapicera.",
  apoya_mano: "Norma apoya la mano sobre tu libreta, sin abrirla.",
  saca_mano: "Norma saca la mano de tu libreta.",
  timbre: "Suena el timbre del recreo.",
};

export const espera = "Norma te mira por encima de los anteojos.";
export const noSeEntendio = "Más despacio, Juli. Decímelo de nuevo.";

// Lo que se entendió de cada respuesta.
export const hechos: Record<Hecho, string> = {
  ocupada: "tenía las manos en su hoja",
  manos: "frenó la pintura",
  huellas: "levantó la hoja",
  pelea: "ya se habían arreglado",
  lo_culpa: "culpa a Bruno",
  lo_cuida: "no culpa a nadie",
  miente: "dice que Bruno miente",
  se_culpa: "se culpa",
  niega: "niega la discusión",
  nada: "no contestó",
  repite: "repite lo que ya dijo",
  insiste: "vuelve a culpar a Bruno",
  contesta: "contestó, sin nada nuevo",
};
