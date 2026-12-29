import type { Actitud, Escena, FraseNorma, Hecho, Tema } from "../../reglas/tipos";

// Para quien saltea la cinemática: lo mínimo para poder jugar. Quien la ve no lee esto.
// Cuenta lo que vio Juli, así que no dice quién volcó el frasco.
export const paraJugar = {
  titulo: "Necesitás leer esto para jugar",
  textos: [
    "Comienza la hora de plástica. Vos sos Juli y te sentás con Bruno.",
    "La mesa es chica. Discuten por el lugar, pero se arreglan.",
    "Bruno corre su hoja y vos apoyás la tuya con las dos manos.",
    "Oís un golpe. El frasco de acrílico ya está volcado.",
    "Lo frenás con las manos y levantás la hoja de Bruno por los bordes.",
  ],
};

// Lo que dice Bruno, y lo que hace mientras tanto. Lo segundo se ve: solo lo dice el lector de pantalla.
export const pasillo: Record<Actitud, { dice: string; hace: string }> = {
  duda: { dice: "No sé cómo pasó. Yo estaba corriendo la hoja.", hace: "Bruno llora y se mira las manos." },
  acusa: { dice: "¡Veinte minutos me llevó! ¡Mirá lo que me hiciste!", hace: "Bruno llora y te mira fijo." },
};

export const entrada = "Entrás a dirección a hablar con la Directora.";

// Lo primero que dice Norma. En la segunda, Bruno se mueve del otro lado del vidrio.
export const apertura: readonly [string, string, string] = [
  "Es la primera vez que te veo acá, Juli. La seño los trajo directo del aula, así que nadie habló con nadie.",
  "Bruno está del otro lado de la puerta. Al que me cuente quién fue, lo mando al recreo.",
  "Espero que puedas explicarme lo que pasó, sino voy a citar a tus padres.",
];

// Lo que hace Bruno en el vidrio se ve y se oye. Estos textos solo los dice el lector de pantalla.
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
  pelea: "¿Cómo se llevaban ustedes dos antes de esto?",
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
  manos: "frenó el acrílico",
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
