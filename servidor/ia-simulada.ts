import type { Idioma } from "../src/red/tipos";
import type { Clasificacion, Tema } from "../src/reglas/tipos";
import { TEXTOS } from "../src/textos/todos";
import { SinCupo, type IA } from "./ia";
import { escribirRespuesta } from "./respuesta";

// Hace de Norma mientras se desarrolla: no usa ningún modelo ni gasta cupo.
// Entiende pocas frases y contesta siempre parecido. No llega a la versión publicada.

type Entiende = [busca: RegExp, entendio: Partial<Clasificacion>, reaccion: string][];

const EN_ESPANOL: Entiende = [
  [/bruno.*(?:idiota|tonto)/i, { insulto: "bruno" }, "Eso no se dice."],
  [/idiota|tonta|bruja|vieja/i, { insulto: "norma" }, "Eso no se dice."],
  [/fui yo/i, { seCulpa: true }, "Muy rápido confesás."],
  [/no discut|no pele/i, { niegaDiscusion: true }, "Tengo entendido otra cosa."],
  [/arregl|amig|perd[oó]n/i, { pistas: ["pelea"] }, "Eso cambia un poco el asunto."],
  [/borde|levant/i, { pistas: ["huellas"] }, "Con cuidado, entonces."],
  [/fren|salv|limpi/i, { pistas: ["manos"] }, "Así que quisiste ayudar."],
  [/mi hoja|dos manos/i, { pistas: ["ocupada"] }, "Las dos manos ocupadas. Bien."],
  [/no (?:lo |la )?vi|nadie|no s[eé] qui[eé]n/i, { sobreBruno: "lo_cuida" }, "Al menos es honesto."],
  [/bruno|fue [eé]l/i, { sobreBruno: "lo_culpa" }, "Decirlo no alcanza."],
  // Es lo que se contesta a "¿Seguro que no hiciste nada?".
  [/jur|hice nada/i, {}, ""],
  [/^(?:yo )?no s[eé]\W*$/i, { evade: true }, "«No sé» es poco."],
  [/^no\b|no s[eé]|baño|lavar|me quiero ir|yo no/i, { evade: true }, "Eso no contesta mi pregunta."],
];

const EN_INGLES: Entiende = [
  [/bruno.*(?:idiot|stupid)/i, { insulto: "bruno" }, "We don't say that."],
  [/idiot|stupid|witch|old hag/i, { insulto: "norma" }, "We don't say that."],
  [/it was me|i did it/i, { seCulpa: true }, "You confess very quickly."],
  [/(?:didn.?t|never) (?:argue|fight)/i, { niegaDiscusion: true }, "That's not what I heard."],
  [/made up|friends|sorry/i, { pistas: ["pelea"] }, "That changes things a little."],
  [/edge|lift|pick/i, { pistas: ["huellas"] }, "Carefully, then."],
  [/stop|sav(?:e|ing)|clean/i, { pistas: ["manos"] }, "So you wanted to help."],
  [/my paper|both hands/i, { pistas: ["ocupada"] }, "Both hands busy. Good."],
  [/(?:didn.?t|never) (?:see|saw)|nobody|don.?t know who/i, { sobreBruno: "lo_cuida" }, "At least that's honest."],
  [/bruno|was him|he did/i, { sobreBruno: "lo_culpa" }, "Saying it is not enough."],
  // Es lo que se contesta a "Are you sure you didn't do anything?".
  [/swear|did nothing|do anything/i, {}, ""],
  [/^i (?:don.?t know|dunno)\W*$|^(?:idk|dunno)\W*$/i, { evade: true }, "“I don't know” is not much."],
  [/^no\b|don.?t know|bathroom|wash|want to go|wasn.?t me/i, { evade: true }, "That doesn't answer my question."],
];
const ENTIENDE: Record<Idioma, { frases: Entiende; nada: string }> = {
  es: { frases: EN_ESPANOL, nada: "Ajá." },
  en: { frases: EN_INGLES, nada: "Mm-hmm." },
};

export const iaSimulada: IA = async ({ idioma, mensaje, temas }, gastar) => {
  gastar(0);
  // Para probar a mano qué pasa cuando algo falla.
  if (mensaje === "sin cupo") throw new SinCupo();
  if (mensaje === "ilegible") return "esto no es lo que se pidió";

  const [, entendio, reaccion] = ENTIENDE[idioma].frases.find(([busca]) => busca.test(mensaje)) ?? [null, {}, ""];
  const yaLoDijo: readonly Tema[] = entendio.pistas?.filter((pista) => pista !== "ocupada") ?? [];
  const tema = temas.slice(0, 2).find((candidato) => !yaLoDijo.includes(candidato));
  return escribirRespuesta([reaccion, tema && TEXTOS[idioma].charla.preguntas[tema]].filter(Boolean).join(" ") || ENTIENDE[idioma].nada, {
    pistas: [],
    sobreBruno: "nada",
    seCulpa: false,
    niegaDiscusion: false,
    evade: false,
    insulto: "nadie",
    alerta: "ninguna",
    ...entendio,
  });
};
