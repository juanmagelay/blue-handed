import type { Actitud } from "../../reglas/tipos";
import type { FallaDeNorma } from "../../red/tipos";

export const inicio = {
  titulo: "Manos azules",
  bajada: "Sos Juli. Alguien arruinó el trabajo de un compañero y te llevan a dirección.",
  // Se lee antes de empezar.
  aviso: "Si escribís con tus palabras, Norma te contesta con inteligencia artificial. No pongas tu nombre ni otros datos tuyos.",
  empezar: "Empezar",
};

// Títulos de cada lugar. Solo los dice el lector de pantalla.
export const lugares = {
  aula: "En el aula",
  pasillo: "En el pasillo",
  despacho: "El despacho de Norma",
};

export const dialogo = {
  nombre: "Diálogo",
  seguir: "Seguir",
  respuestas: "¿Qué le decís? Elegí una respuesta o escribí la tuya.",
  escribir: "Escribí lo que quieras responder",
  enviar: "Enviar",
};

const CON_LA_LISTA = "Podés seguir con las respuestas sugeridas.";
export const fallas: Record<Exclude<FallaDeNorma, "no_entendio">, string> = {
  limite: `Son muchos mensajes seguidos. Esperá un minuto para volver a escribir. ${CON_LA_LISTA}`,
  sin_ia: `Norma ya no contesta mensajes escritos por hoy. ${CON_LA_LISTA}`,
  falla: `El mensaje no llegó. Probá de nuevo. ${CON_LA_LISTA}`,
  pedido: `El mensaje no llegó. ${CON_LA_LISTA}`,
};

// Los indicadores que están siempre arriba.
export const indicadores = {
  titulo: "Cómo venís",
  confianza: "Confianza de Norma",
  amistad: "Amistad con Bruno",
  recorrido: (desde: string, hasta: string) => `De ${desde} a ${hasta}`,
};

export const personajes = { norma: "Norma", juli: "Juli", bruno: "Bruno" };

// Se lee en voz alta como "Norma confía más" o "Bruno se aleja un poco".
export const signos = {
  entendido: "Se entendió:",
  norma: { sube: "confía más", baja: "confía menos", igual: "sigue igual" },
  bruno: { sube: "se acerca", baja: "se aleja", igual: "sigue igual" },
  intensidad: ["un poco", "", "mucho"],
};

// El escritorio se dibuja. Esto es lo que lee el lector de pantalla.
export const escritorio = {
  titulo: "Sobre el escritorio",
  tuLibreta: "Tu libreta:",
  libretaDeBruno: "La libreta de Bruno:",
  cerrada: "cerrada",
  abierta: "abierta",
  conMano: "cerrada, con la mano de Norma encima",
  lapicera: "La lapicera:",
  tapada: "tapada",
  destapada: "destapada",
};

export const final = {
  denuevo: "Volver a jugar",
  alInicio: "Volver al inicio",
  // Al volver a jugar, toca la otra actitud.
  otraVez: {
    duda: "La próxima vez, Bruno te va a culpar.",
    acusa: "La próxima vez, Bruno no va a saber cómo pasó.",
  } satisfies Record<Actitud, string>,
};
