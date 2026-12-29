// Bruno no sabe cómo se derramó la pintura, o cree que fue Juli.
export type Actitud = "duda" | "acusa";

// Lo que Juli puede explicar a su favor.
export type Pista = "ocupada" | "manos" | "huellas" | "pelea";

// Lo que Norma pregunta durante la charla.
export type Tema = "manos" | "huellas" | "pelea" | "frasco";

export type SobreBruno = "nada" | "lo_culpa" | "lo_cuida" | "miente";

// Lo que la IA entendió de un mensaje. No decide nada más.
export interface Clasificacion {
  pistas: Pista[];
  sobreBruno: SobreBruno;
  seCulpa: boolean;
  niegaDiscusion: boolean;
  evade: boolean;
  insulto: "nadie" | "norma" | "bruno";
  alerta: "ninguna" | "inapropiado" | "riesgo";
}

// La clasificación ya corregida por el juego.
export interface Lectura extends Clasificacion {
  // Dice que otra persona le contó quién fue.
  testigo: boolean;
  // Todo lo que dice es "no sé".
  noSabe: boolean;
}

export const LECTURA_VACIA: Readonly<Lectura> = {
  pistas: [],
  sobreBruno: "nada",
  seCulpa: false,
  niegaDiscusion: false,
  evade: false,
  insulto: "nadie",
  alerta: "ninguna",
  testigo: false,
  noSabe: false,
};

// En qué punto está la charla cuando Juli contesta. Cambia cómo se lee el mensaje.
export interface Contexto {
  // Norma le acaba de preguntar si está segura de que fue Bruno.
  confirmando: boolean;
  // Juli dijo "fui yo" y Norma no le creyó.
  trasCulparse: boolean;
  // Norma le acaba de preguntar si está segura de que no hizo nada.
  seguroQueNo: boolean;
}

// Lo que un idioma tiene que saber hacer para que el juego lea los mensajes.
export interface Lector {
  esRiesgo(mensaje: string): boolean;
  // Si es seguro que no explica nada, sin preguntarle a la IA.
  noExplica(mensaje: string, contexto: Contexto): boolean;
  corregir(clasificacion: Clasificacion, mensaje: string, contexto: Contexto): Lectura;
}

export type Hecho =
  | Pista
  | "lo_culpa"
  | "lo_cuida"
  | "miente"
  | "se_culpa"
  | "niega"
  | "nada"
  | "repite"
  | "insiste"
  | "contesta";

export type NotaJuli =
  | "acuso_sin_ver"
  | "invento_acusacion"
  | "se_culpo"
  | "insulto_norma"
  | "insulto_bruno"
  | "no_explico";
export type NotaBruno = "acuso_sin_ver";

export type IdFinal = "A1" | "A2" | "B1" | "B2" | "C" | "insulto" | "no_explica" | "riesgo";

export interface Final {
  id: IdFinal;
  bruno: Actitud;
  testigo: boolean;
  // Juli no explicó nada hasta que se terminó la charla, y Sofi lo aclaró por ella.
  sinExplicar?: "no_se" | "otra_cosa";
  // Sin nota, la libreta queda cerrada.
  libretas: { juli: NotaJuli | null; bruno: NotaBruno | null };
}

export interface Partida {
  bruno: Actitud;
  fase: "charla" | "ultima" | "fin";
  confianza: number;
  amistad: number;
  respuestas: number;
  // Respuestas que dura la charla antes del timbre.
  limite: number;
  // Evasivas seguidas.
  vacios: number;
  // Cuántas respuestas seguidas no explican nada, y cuántas de esas son "no sé".
  sinExplicar: number;
  sinSaber: number;
  vistas: Hecho[];
  preguntados: Tema[];
  tema: Tema | "inicio";
  acusaciones: number;
  confirmando: boolean;
  testigo: boolean;
  seCulpo: boolean;
  oportunidad: "sin_usar" | "abierta" | "usada";
  lapiceraDestapada: boolean;
  siluetaVista: boolean;
  final: Final | null;
}

export type FraseNorma =
  | "segura"
  | "ultima_pregunta"
  | "ultima_oportunidad"
  | "no_coincide"
  | "entonces_quien"
  | "que_pase_bruno"
  | "sin_insultos"
  | "se_termino";

export type Escena = "destapa" | "tapa" | "apoya_mano" | "saca_mano" | "silueta" | "timbre";

// Lo que pasa después de cada respuesta, en orden. La pantalla solo lo muestra.
export type Suceso =
  | { tipo: "signos"; hechos: Hecho[]; norma: number; bruno: number }
  // Norma reacciona a lo que dijo Juli y pregunta por ese tema.
  | { tipo: "reaccion"; pregunta: Tema | null }
  | { tipo: "norma"; frase: FraseNorma }
  | { tipo: "escena"; escena: Escena }
  | { tipo: "final"; final: Final };

export interface Turno {
  partida: Partida;
  sucesos: Suceso[];
}
