import type { IdSugerida } from "../reglas/sugeridas";
import type { Actitud, Lectura } from "../reglas/tipos";

// Lo que se mandan el navegador y el servidor.

// En qué idioma se juega. Cada uno tiene su página.
export type Idioma = "es" | "en";

export const RUTA_DE_NORMA = "/api/norma";
export const LARGO_MENSAJE = 260;
// La partida más larga posible no llega a esta cantidad de respuestas.
export const MAX_TURNOS = 14;

// Un turno que ya pasó: una respuesta sugerida, o un mensaje que el servidor leyó y firmó.
export type TurnoPasado = { sugerida: IdSugerida } | { sello: string };

// En qué punto está la partida. Alcanza para que el servidor la rehaga.
export interface PartidaJugada {
  idioma: Idioma;
  bruno: Actitud;
  turnos: TurnoPasado[];
}

// El navegador no manda instrucciones ni lo que dijo Norma: solo qué turnos hubo y el mensaje nuevo.
export interface PedidoANorma extends PartidaJugada {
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
  // Se usó lo que se puede gastar por hora.
  | "pausa"
  // No hay conexión, o algo falló del otro lado.
  | "falla"
  // El pedido no tiene sentido.
  | "pedido";

// ---------- Contestar hablando

export const RUTA_DE_VOZ = "/api/voz";
// Alcanza para contar todo lo que pasó de una vez, pensando mientras se habla.
export const SEGUNDOS_DE_VOZ = 22;
// Lo más que puede pesar un audio, en bytes. Uno de 22 segundos anda por los 90.000.
export const PESO_DE_VOZ = 140_000;

// Si el servidor puede pasar una voz a texto.
export interface HayVoz {
  hay: boolean;
}

export interface PedidoDeVoz extends PartidaJugada {
  // En base64.
  audio: string;
}

export interface RespuestaDeVoz {
  texto: string;
  // Si dijo más de lo que entra en un mensaje.
  cortado: boolean;
}

export type FallaDeVoz =
  | FallaDeNorma
  // Se usó lo que se puede gastar por día en pasar voces a texto. Escribir se puede.
  | "voz_agotada";
