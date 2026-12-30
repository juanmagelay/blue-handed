import { contextoDe, porAdelantarse, temasPendientes } from "../src/reglas/partida";
import type { Lector, Lectura, Partida, Tema } from "../src/reglas/tipos";
import type { Mensaje } from "./ia";
import { escribirRespuesta } from "./respuesta";

type Escena =
  | "apertura"
  | "confirmar"
  | "ultima_oportunidad"
  | "entonces_quien"
  | "ultima_pregunta"
  | "no_coincide";

// Lo que se le dice al modelo en un idioma. El contenido no está en este repositorio: se agrega al armar el juego.
export interface Instrucciones {
  prompt: string;
  temas: Record<Tema, string>;
  escenas: Record<Escena, string>;
  // Se completan con el tema que toca.
  preguntar: string;
  preguntarOtro: string;
  noPreguntar: string;
  soloReaccionar: string;
}

// Un turno que ya pasó, con lo que Norma terminó diciendo.
export interface Recuerdo {
  antes: Partida;
  mensaje: string;
  respuesta: string;
  lectura: Lectura;
}

// Lo que Norma todavía puede preguntar. Vacío si le toca solo reaccionar, porque después suena el timbre.
export const temasPara = (partida: Partida, mensaje: string, lector: Lector): Tema[] =>
  partida.fase === "charla" &&
  partida.respuestas < partida.limite - 1 &&
  !(porAdelantarse(partida) && lector.noExplica(mensaje, contextoDe(partida)))
    ? temasPendientes(partida)
    : [];

export function escenaDe(partida: Partida): Escena | null {
  if (partida.confirmando) return "confirmar";
  if (partida.fase === "ultima") return partida.seCulpo ? "no_coincide" : "ultima_pregunta";
  if (partida.oportunidad === "abierta") return "ultima_oportunidad";
  if (partida.tema === "inicio") return partida.respuestas === 0 ? "apertura" : "entonces_quien";
  return null;
}

function situacion(partida: Partida, mensaje: string, textos: Instrucciones, lector: Lector): string {
  const escena = escenaDe(partida);
  const partes = escena ? [textos.escenas[escena]] : [];
  if (partida.fase === "charla") {
    const [tema, otro] = temasPara(partida, mensaje, lector);
    if (!tema) partes.push(textos.soloReaccionar);
    else {
      partes.push(textos.preguntar.replace("{tema}", textos.temas[tema]));
      partes.push(otro ? textos.preguntarOtro.replace("{tema}", textos.temas[otro]) : textos.noPreguntar);
    }
  }
  return partes.join(" ");
}

const conSituacion = (partida: Partida, mensaje: string, textos: Instrucciones, lector: Lector) =>
  `[${situacion(partida, mensaje, textos, lector)}]\n${mensaje}`;

export function armarMensajes(
  textos: Instrucciones,
  lector: Lector,
  recuerdos: readonly Recuerdo[],
  partida: Partida,
  mensaje: string,
): Mensaje[] {
  return [
    { role: "system", content: textos.prompt },
    ...recuerdos.flatMap((recuerdo): Mensaje[] => [
      { role: "user", content: conSituacion(recuerdo.antes, recuerdo.mensaje, textos, lector) },
      { role: "assistant", content: escribirRespuesta(recuerdo.respuesta, recuerdo.lectura) },
    ]),
    { role: "user", content: conSituacion(partida, mensaje, textos, lector) },
  ];
}
