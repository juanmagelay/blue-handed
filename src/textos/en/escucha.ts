// Lo que necesita quien pasa la voz a texto. Depende del idioma.

export const idioma = "en";

// Nombres y cosas del juego, para que los escriba bien. No puede inclinar hacia una respuesta.
export const pista = "Juli, Norma, Sofi, Miss Carla, acrylic paint, jar.";

// Frases que Whisper escribe cuando no oye nada. Las aprendió de los subtítulos de videos.
const INVENTOS = [
  /subtitles? (?:by|created|made|provided)|(?:captions?|captioned|transcribed|transcription) by/i,
  /amara\.?org/i,
  /thank(?:s| you)(?: (?:so|very) much)? for (?:watching|listening|viewing|joining|tuning)\b[^,]*$/i,
  /(?:don.?t forget to |please )?(?:like and )?subscribe\b/i,
  /see you (?:guys )?(?:in the )?next (?:time|video|one|week)/i,
  /\bwww\.|https?:/i,
  /^\P{L}*(?:upbeat |soft |gentle |dramatic )?(?:music|applause|silence|blank_?audio)(?: playing)?\P{L}*$/iu,
];
// Lo que más inventa en un silencio, y también lo puede decir alguien. Si no dijo nada más, no cuenta: se le pide que
// pruebe de nuevo, y no pierde el turno. Si vino con otra cosa, queda.
const SOLAS = /^(?:thank you(?: (?:so|very) much)?|thanks|bye(?: bye)?|you|okay|oh)$/;

const soloPalabras = (texto: string) => texto.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

// Saca las oraciones inventadas y deja las demás: a veces las agrega después de algo que sí se dijo.
export function quitarInventos(texto: string): string {
  const queda = texto
    .replace(/([.!?…])\s+/g, "$1\n")
    .split("\n")
    .filter((oracion) => !INVENTOS.some((invento) => invento.test(oracion)))
    .join(" ");
  const palabras = soloPalabras(queda);
  // "Thank you. Thank you." también es un silencio.
  if (queda.split(/[.!?…]\s*/).every((oracion) => !oracion.trim() || SOLAS.test(soloPalabras(oracion)))) return "";
  // En un silencio también puede repetir la pista.
  return palabras.split(" ").length > 2 && soloPalabras(pista).includes(palabras) ? "" : queda;
}
