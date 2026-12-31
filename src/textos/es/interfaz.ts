import { LARGO_MENSAJE, SEGUNDOS_DE_VOZ, type FallaDeNorma } from "../../red/tipos";

export const inicio = {
  titulo: "Manos en la masa",
  bajada: "Comienza la hora de plástica. Vos sos Juli y te sentás con Bruno.",
  // Se lee antes de empezar. Lo breve está siempre a la vista, y lo demás se despliega con "mas".
  breve: "Norma es una IA. No le digas tu nombre.",
  mas: "Más sobre la IA",
  aviso:
    "Norma es una inteligencia artificial y puede equivocarse. Lo que escribís pasa por Cloudflare solo para contestarte, y el juego no lo guarda. Si no querés, podés jugar con las respuestas sugeridas. Usalo solo para jugar. No pongas tu nombre ni otros datos tuyos.",
  // Si además se puede contestar hablando.
  avisoConVoz:
    "Norma es una inteligencia artificial y puede equivocarse. Lo que escribís o decís pasa por Cloudflare solo para contestarte, y el juego no lo guarda. Si no querés, podés jugar con las respuestas sugeridas. Usalo solo para jugar. No digas tu nombre ni otros datos tuyos.",
  empezar: "Empezar",
  autor: { antes: "Hecho por ", nombre: "Juan Manuel Gelay", despues: ".", link: "https://juanmagelay.github.io/" },
};

// El nombre del selector de idioma. Solo lo dice el lector de pantalla.
export const idioma = "Idioma";

// Lo que se ve si alguien mete el juego adentro de otra página.
export const adentroDeOtra = {
  texto: "Manos en la masa se juega en su propia página.",
  abrir: "Abrir el juego",
};

// Títulos de cada lugar. Solo los dice el lector de pantalla.
export const lugares = {
  pasillo: "En el pasillo",
  despacho: "El despacho de Norma",
};

export const dialogo = {
  nombre: "Diálogo",
  seguir: "Seguir",
  respuestas: "¿Qué le decís? Elegí una respuesta o escribí la tuya.",
  escribir: "Tu respuesta",
  enviar: "Enviar",
};

// Contestar hablando. Lo que se dice queda escrito en el campo y no se manda solo.
export const voz = {
  // Lo que hace el botón. Solo lo dice el lector de pantalla.
  hablar: "Hablar",
  terminar: "Terminar de hablar",
  // Van siempre en el mismo lugar, debajo del campo. El primero está antes de que se toque nada.
  avisos: {
    listo: "Tu voz se pasa a texto por internet y no se guarda.",
    escuchando: `Te escucho, hasta ${SEGUNDOS_DE_VOZ} segundos. Tocá para terminar.`,
    // Ya se oye una voz.
    oyendo: "Te estoy oyendo. Tocá para terminar.",
    // Pasó un rato y no se oye nada.
    sin_voz: "No te oigo. Hablá más cerca o más fuerte.",
    pasando: "Pasando tu voz a texto.",
    leelo: "Leelo antes de enviarlo. Podés corregirlo.",
    cortado: `Se cortó en ${LARGO_MENSAJE} letras. Leelo antes de enviarlo.`,
    permiso: "El micrófono no tiene permiso. Podés escribir.",
    // Solo se ve al probar el juego en una dirección sin https.
    sin_https: "Acá el micrófono necesita https. Podés escribir.",
    sin_microfono: "No se encontró un micrófono. Podés escribir.",
    no_entendio: "No se entendió. Probá de nuevo o escribí.",
    falla: "Tu voz no llegó. Probá de nuevo o escribí.",
    limite: "Son muchos mensajes seguidos. Esperá un minuto.",
    voz_agotada: "Por hoy no puedo interpretar más tus audios. Podés escribir.",
  },
  // Para quien no ve el campo.
  quedo: (texto: string) => `Quedó escrito: «${texto}».`,
};

const CON_LA_LISTA = "Podés seguir con las respuestas sugeridas.";
export const fallas: Record<Exclude<FallaDeNorma, "no_entendio">, string> = {
  limite: `Son muchos mensajes seguidos. Esperá un minuto para volver a escribir. ${CON_LA_LISTA}`,
  sin_ia: `Norma ya no contesta mensajes escritos ni hablados por hoy. ${CON_LA_LISTA}`,
  pausa: `Norma no puede contestar mensajes escritos ni hablados por un rato. ${CON_LA_LISTA}`,
  falla: `El mensaje no llegó. Probá de nuevo. ${CON_LA_LISTA}`,
  pedido: `El mensaje no llegó. ${CON_LA_LISTA}`,
};

// Los indicadores que están siempre arriba.
export const indicadores = {
  titulo: "Cómo venís",
  confianza: "Confianza de Norma",
  amistad: "Amistad con Bruno",
};

export const personajes = { norma: "Norma", juli: "Juli", bruno: "Bruno", sofi: "Sofi", seno: "La seño" };

// El botón que apaga y prende todo lo que se oye.
export const sonido = "Sonido";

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
  pruebas: [
    "La hoja de Bruno está manchada de azul, con tus dedos marcados.",
    "El frasco de acrílico está casi vacío.",
    "Tus manos están azules.",
  ],
};

export const final = {
  denuevo: "Volver a jugar",
  // A la primera pantalla, para ver de nuevo la cinemática o cambiar de idioma.
  menu: "Ir al menú",
  alInicio: "Volver al inicio",
};
