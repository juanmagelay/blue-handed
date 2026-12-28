import type { IdSugerida } from "../reglas/sugeridas";
import type { Actitud, Lectura } from "../reglas/tipos";

// Lo que se mandan el navegador y el servidor.

export const RUTA_DE_NORMA = "/api/norma";
export const LARGO_MENSAJE = 200;
// La partida más larga posible no llega a esta cantidad de respuestas.
export const MAX_TURNOS = 14;

// Un turno que ya pasó: una respuesta sugerida, o un mensaje que el servidor leyó y firmó.
export type TurnoPasado = { sugerida: IdSugerida } | { sello: string };

// El navegador no manda instrucciones ni lo que dijo Norma: solo qué turnos hubo y el mensaje nuevo.
export interface PedidoANorma {
  bruno: Actitud;
  turnos: TurnoPasado[];
  mensaje: string;
}

export interface RespuestaDeNorma {
  lectura: Lectura;
  respuesta: string;
  sello: string;
}

export type FallaDeNorma =
  // La IA contestó algo que no se puede leer.
  | "no_entendio"
  // Demasiados mensajes seguidos.
  | "limite"
  // No queda cupo por hoy, o el juego se publicó sin IA.
  | "sin_ia"
  // No hay conexión, o algo falló del otro lado.
  | "falla"
  // El pedido no tiene sentido.
  | "pedido";
