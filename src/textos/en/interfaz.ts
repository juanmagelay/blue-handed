import { LARGO_MENSAJE, SEGUNDOS_DE_VOZ, type FallaDeNorma } from "../../red/tipos";

export const inicio = {
  titulo: "Blue-handed",
  bajada: "Art class begins. You are Juli, and you sit down with Bruno.",
  breve: "Norma is an AI. Don't tell her your name.",
  mas: "More about the AI",
  aviso:
    "Norma is an artificial intelligence and can make mistakes. What you type goes through Cloudflare only to answer you, and the game doesn't save it. If you'd rather not, you can play with the suggested answers. Use it only to play. Don't enter your name or any other details about yourself.",
  avisoConVoz:
    "Norma is an artificial intelligence and can make mistakes. What you type or say goes through Cloudflare only to answer you, and the game doesn't save it. If you'd rather not, you can play with the suggested answers. Use it only to play. Don't give your name or any other details about yourself.",
  empezar: "Start",
  autor: { antes: "Made by ", nombre: "Juan Manuel Gelay", despues: ".", link: "https://juanmagelay.github.io/" },
};

export const idioma = "Language";

export const adentroDeOtra = {
  texto: "Blue-handed is played on its own page.",
  abrir: "Open the game",
};

export const lugares = {
  pasillo: "In the hallway",
  despacho: "Norma's office",
};

export const dialogo = {
  nombre: "Dialogue",
  seguir: "Next",
  respuestas: "What do you tell her? Pick an answer or write your own.",
  escribir: "Your answer",
  enviar: "Send",
};

export const voz = {
  hablar: "Speak",
  terminar: "Stop speaking",
  avisos: {
    listo: "Your voice is turned into text online and isn't saved.",
    escuchando: `I'm listening, up to ${SEGUNDOS_DE_VOZ} seconds. Tap to finish.`,
    oyendo: "I can hear you. Tap to finish.",
    sin_voz: "I can't hear you. Speak closer or louder.",
    pasando: "Turning your voice into text.",
    leelo: "Read it before you send it. You can fix it.",
    cortado: `It was cut at ${LARGO_MENSAJE} letters. Read it before you send it.`,
    permiso: "The microphone doesn't have permission. You can type.",
    sin_https: "The microphone needs https here. You can type.",
    sin_microfono: "No microphone was found. You can type.",
    no_entendio: "I didn't get that. Try again or type.",
    falla: "Your voice didn't get through. Try again or type.",
    limite: "That's a lot of messages in a row. Wait one minute.",
    voz_agotada: "I can't turn any more voice into text today. You can type.",
  },
  quedo: (texto: string) => `It now says: “${texto}”.`,
};

const CON_LA_LISTA = "You can keep going with the suggested answers.";
export const fallas: Record<Exclude<FallaDeNorma, "no_entendio">, string> = {
  limite: `That's a lot of messages in a row. Wait one minute before you write again. ${CON_LA_LISTA}`,
  sin_ia: `Norma isn't answering typed or spoken messages anymore today. ${CON_LA_LISTA}`,
  pausa: `Norma can't answer typed or spoken messages for a while. ${CON_LA_LISTA}`,
  falla: `Your message didn't get through. Try again. ${CON_LA_LISTA}`,
  pedido: `Your message didn't get through. ${CON_LA_LISTA}`,
};

export const indicadores = {
  titulo: "How it's going",
  confianza: "Norma's trust",
  amistad: "Friendship with Bruno",
};

export const personajes = { norma: "Norma", juli: "Juli", bruno: "Bruno", sofi: "Sofi", seno: "Miss Carla" };

export const sonido = "Sound";

export const signos = {
  entendido: "Understood:",
  norma: { sube: "softens", baja: "hardens", igual: "stays the same" },
  bruno: { sube: "warms up", baja: "pulls away", igual: "stays the same" },
  intensidad: ["a little", "", "a lot"],
};

export const escritorio = {
  titulo: "On the desk",
  tuLibreta: "Your notebook:",
  libretaDeBruno: "Bruno's notebook:",
  cerrada: "closed",
  abierta: "open",
  conMano: "closed, with Norma's hand on top",
  lapicera: "The pen:",
  tapada: "capped",
  destapada: "uncapped",
  pruebas: [
    "Bruno's paper is stained blue, with your finger marks on it.",
    "The jar of paint is almost empty.",
    "Your hands are blue.",
  ],
};

export const final = {
  denuevo: "Play again",
  menu: "Go to the menu",
  alInicio: "Back to the start",
};
