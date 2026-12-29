import type { Clasificacion, Tema } from "../src/reglas/tipos";
import { charla } from "../src/textos";
import { SinCupo, type IA } from "./ia";
import { escribirRespuesta } from "./respuesta";

// Hace de Norma mientras se desarrolla: no usa ningún modelo ni gasta cupo.
// Entiende pocas frases y contesta siempre parecido. No llega a la versión publicada.

const ENTIENDE: [busca: RegExp, entendio: Partial<Clasificacion>, reaccion: string][] = [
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

export const iaSimulada: IA = async ({ mensaje, temas }, gastar) => {
  gastar(0);
  // Para probar a mano qué pasa cuando algo falla.
  if (mensaje === "sin cupo") throw new SinCupo();
  if (mensaje === "ilegible") return "esto no es lo que se pidió";

  const [, entendio, reaccion] = ENTIENDE.find(([busca]) => busca.test(mensaje)) ?? [null, {}, ""];
  const yaLoDijo: readonly Tema[] = entendio.pistas?.filter((pista) => pista !== "ocupada") ?? [];
  const tema = temas.slice(0, 2).find((candidato) => !yaLoDijo.includes(candidato));
  return escribirRespuesta([reaccion, tema && charla.preguntas[tema]].filter(Boolean).join(" ") || "Ajá.", {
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
