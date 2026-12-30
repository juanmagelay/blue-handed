import { oraciones } from "../../voz/oraciones";
import type { Lengua } from "../tipos";

// Lo que cambia según cómo se escribe en inglés.
export const lengua: Lengua = {
  idioma: "en",
  // No hay nada que marque dónde empieza una pregunta, así que va la oración entera.
  preguntasDe: (texto) => oraciones(texto).filter((oracion) => /\?[”)]*$/.test(oracion)),
  comillas: ["“", "”"],
  mayusculas: (texto) => texto.replace(/\b(the|your|a|as|am) principal\b/gi, (_, antes: string) => `${antes} Principal`),
};
