// Lo que necesita quien pasa la voz a texto. Depende del idioma.

export const idioma = "es";

// Nombres y cosas del juego, para que los escriba bien. No puede inclinar hacia una respuesta.
export const pista = "Juli, Norma, Sofi, la seño, acrílico, frasco.";

// Frases que Whisper escribe cuando no oye nada. Las aprendió de los subtítulos de videos.
const INVENTOS = [
  /subt[ií]tul(?:os?|ado) (?:realizad|hech|por|de|en|del)/i,
  /amara\.?org/i,
  /gracias por (?:ver|mirar|su atenci[oó]n)/i,
  /suscr[ií]b(?:ete|ase|anse|ite)/i,
  /(?:nos vemos|hasta) (?:en )?(?:el|la) pr[oó]xim[oa]/i,
  /\bwww\.|https?:/i,
  /^\P{L}*m[uú]sica\P{L}*$/iu,
];

const soloPalabras = (texto: string) => texto.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

// Saca las oraciones inventadas y deja las demás: a veces las agrega después de algo que sí se dijo.
export function quitarInventos(texto: string): string {
  const queda = texto
    .replace(/([.!?…])\s+/g, "$1\n")
    .split("\n")
    .filter((oracion) => !INVENTOS.some((invento) => invento.test(oracion)))
    .join(" ");
  // En un silencio también puede repetir la pista.
  const palabras = soloPalabras(queda);
  return palabras.split(" ").length > 2 && soloPalabras(pista).includes(palabras) ? "" : queda;
}
