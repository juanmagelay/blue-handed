import { LARGO_MENSAJE, type RespuestaDeVoz } from "./tipos";

// Deja un texto en lo que entra en un mensaje, sin partir una palabra.
export function recortar(texto: string): RespuestaDeVoz {
  if (texto.length <= LARGO_MENSAJE) return { texto, cortado: false };
  const espacio = texto.lastIndexOf(" ", LARGO_MENSAJE);
  return { texto: texto.slice(0, espacio > 0 ? espacio : LARGO_MENSAJE).trimEnd(), cortado: true };
}
