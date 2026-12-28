import type { Actitud } from "../../reglas/tipos";

export const inicio = {
  titulo: "Manos azules",
  bajada: [
    "Sos Juli. Alguien arruinó con pintura azul el trabajo de un compañero, y te llevan a dirección.",
    "Hablá con Norma, la directora, antes de que decida citar a tus padres.",
  ],
  duracion: "Dura unos minutos y tiene cinco finales.",
  empezar: "Empezar",
};

export const aula = { titulo: "En el aula", seguir: "Salir al pasillo" };
export const pasillo = { titulo: "En el pasillo", seguir: "Entrar al despacho" };

export const despacho = {
  titulo: "El despacho de Norma",
  charla: "La charla",
  respuestas: "¿Qué le decís?",
  termino: "La charla terminó",
  verFinal: "Ver qué pasó",
};

export const personajes = { norma: "Norma", juli: "Juli", bruno: "Bruno" };

// Se lee en voz alta como "Norma confía más" o "Bruno se aleja un poco".
export const signos = {
  entendido: "Se entendió:",
  norma: { sube: "confía más", baja: "confía menos", igual: "sigue igual" },
  bruno: { sube: "se acerca", baja: "se aleja", igual: "sigue igual" },
  intensidad: ["un poco", "", "mucho"],
};

export const escritorio = {
  titulo: "Sobre el escritorio",
  tuLibreta: "Tu libreta",
  libretaDeBruno: "La libreta de Bruno",
  cerrada: "Cerrada",
  abierta: "Abierta",
  conMano: "Cerrada, con la mano de Norma encima",
  lapicera: "La lapicera",
  tapada: "Tapada",
  destapada: "Destapada",
};

export const final = {
  confianza: "Confianza de Norma",
  amistad: "Amistad con Bruno",
  recorrido: (desde: string, hasta: string) => `De ${desde} a ${hasta}`,
  denuevo: "Volver a jugar",
  alInicio: "Volver al inicio",
  // Al volver a jugar, toca la otra actitud.
  otraVez: {
    duda: "La próxima vez, Bruno te va a culpar.",
    acusa: "La próxima vez, Bruno no va a saber cómo pasó.",
  } satisfies Record<Actitud, string>,
};
