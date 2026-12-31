import type { Lectura, Partida, Tema } from "../src/reglas/tipos";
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
  // Lo último que le preguntó Norma, en los momentos que tienen una frase fija.
  escenas: Record<Escena, string>;
  // Lo mismo, en los demás. Se completa con la pregunta del juego.
  preguntaste: string;
  soloReaccionar: string;
}

// Un turno que ya pasó, con lo que Norma terminó diciendo.
export interface Recuerdo {
  antes: Partida;
  mensaje: string;
  respuesta: string;
  lectura: Lectura;
}

// La pregunta la puso el juego, y el modelo tiene que saber cuál fue para entender si Juli la contestó.
function loQueLePregunto({ confirmando, fase, seCulpo, oportunidad, tema, respuestas }: Partida, textos: Instrucciones, preguntas: Record<Tema, string>): string {
  const { escenas } = textos;
  if (confirmando) return escenas.confirmar;
  if (fase === "ultima") return seCulpo ? escenas.no_coincide : escenas.ultima_pregunta;
  if (oportunidad === "abierta") return escenas.ultima_oportunidad;
  if (tema === "inicio") return respuestas === 0 ? escenas.apertura : escenas.entonces_quien;
  return textos.preguntaste.replace("{pregunta}", preguntas[tema]);
}

export function armarMensajes(
  textos: Instrucciones,
  preguntas: Record<Tema, string>,
  recuerdos: readonly Recuerdo[],
  partida: Partida,
  mensaje: string,
): Mensaje[] {
  const conSituacion = (antes: Partida, dicho: string) => `[${loQueLePregunto(antes, textos, preguntas)} ${textos.soloReaccionar}]\n${dicho}`;
  return [
    { role: "system", content: textos.prompt },
    ...recuerdos.flatMap((recuerdo): Mensaje[] => [
      { role: "user", content: conSituacion(recuerdo.antes, recuerdo.mensaje) },
      { role: "assistant", content: escribirRespuesta(recuerdo.respuesta, recuerdo.lectura) },
    ]),
    { role: "user", content: conSituacion(partida, mensaje) },
  ];
}
