import type { Actitud, Escena, FraseNorma, Hecho, Tema } from "../../reglas/tipos";

export const paraJugar = {
  titulo: "You need to read this to play",
  textos: [
    "Art class begins. You are Juli, and you sit down with Bruno.",
    "The table is small. You argue over the space, but you work it out.",
    "Bruno slides his paper over, and you set yours down with both hands.",
    "You hear a thud. The jar of paint has already tipped over.",
    "You stop the paint with your hands and lift Bruno's paper by the edges.",
  ],
};

export const pasillo: Record<Actitud, { dice: string; hace: string }> = {
  duda: { dice: "I don't know how it happened. I was moving my paper.", hace: "Bruno cries and looks at his hands." },
  acusa: { dice: "It took me twenty minutes! Look what you did to me!", hace: "Bruno cries and stares right at you." },
};

export const entrada = "You go into the office to talk to the Principal.";

export const apertura: readonly [string, string, string] = [
  "I've never seen you in here, Juli. Miss Carla brought you both straight from class, so nobody has talked to anybody.",
  "Bruno is on the other side of that door. Whoever tells me who did it goes to recess.",
  "I hope you can explain what happened, or I'm calling your parents in.",
];

export const silueta: Record<Actitud, string> = {
  duda: "Behind the glass, Bruno's silhouette hangs its head.",
  acusa: "Behind the glass, Bruno's silhouette points at you.",
};

export const siluetaDespues: Record<Actitud, string> = {
  duda: "Bruno's silhouette still has its head down.",
  acusa: "Bruno's silhouette is still pointing at you.",
};

export const preguntas: Record<Tema, string> = {
  manos: "So why are your hands blue?",
  huellas: "What did you do with Bruno's paper?",
  pelea: "Are you sure you didn't do anything?",
  frasco: "How did the jar tip over?",
};

export const frasesDeNorma: Record<FraseNorma, string> = {
  segura: "Are you sure it was Bruno?",
  ultima_pregunta: "Last question. Who was it, Juli?",
  ultima_oportunidad: "Last chance, Juli. What happened at that table?",
  no_coincide: "That doesn't match anything you've told me.",
  entonces_quien: "Then who was it?",
  que_pase_bruno: "Send Bruno in.",
  sin_insultos: "Nobody gets insulted in this office.",
  se_termino: "The time for explanations is over.",
};

export const escenas: Record<Exclude<Escena, "silueta">, string> = {
  destapa: "Norma uncaps her pen.",
  tapa: "Norma puts the cap back on her pen.",
  apoya_mano: "Norma rests her hand on your notebook, without opening it.",
  saca_mano: "Norma takes her hand off your notebook.",
  timbre: "The recess bell rings.",
};

export const espera = "Norma looks at you over her glasses.";
export const noSeEntendio = "Slow down, Juli. Tell me again.";

export const hechos: Record<Hecho, string> = {
  ocupada: "had her hands on her paper",
  manos: "stopped the paint",
  huellas: "lifted the paper",
  pelea: "they had already made up",
  lo_culpa: "blames Bruno",
  lo_cuida: "blames nobody",
  miente: "says Bruno is lying",
  se_culpa: "blames herself",
  niega: "denies the argument",
  nada: "didn't answer",
  repite: "repeats what she already said",
  insiste: "blames Bruno again",
  contesta: "answered, nothing new",
};
