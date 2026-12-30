// Herramientas para buscar palabras en lo que escribe Juli, en inglés.

// Deja el mensaje como lo esperan los demás patrones: en minúscula y sin apóstrofos.
// "Didn't", "didn’t" y "didnt" son lo mismo, y "you're" se lee como "you are".
// Los que sin apóstrofo serían otra palabra, como "he'll" y "we're", se escriben enteros.
export const preparar = (mensaje: string): string =>
  mensaje
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/n't\b/g, "nt")
    .replace(/'re\b/g, " are")
    .replace(/'ll\b/g, " will")
    .replace(/'ve\b/g, " have")
    .replace(/'d\b/g, " would")
    .replace(/'/g, "")
    .replace(/\b(?:youre|ur|u r)\b/g, "you are")
    .replace(/\bu\b/g, "you")
    .replace(/\b(?:did|do|does|was|is|could|would)n (?=\w)/g, (junto) => `${junto.trim()}t `)
    .replace(/\b(?:dident|didint|diddnt|didn)\b/g, "didnt")
    .replace(/\b(?:wasent|wasnt|wuznt|wansnt)\b/g, "wasnt")
    .replace(/\b(?:did|do|was) not\b/g, (junto) => `${junto.split(" ")[0]}nt`)
    .replace(/\bwuz\b/g, "was");

// Arma un patrón que solo coincide con palabras enteras. El grupo 1 es lo que hay justo antes.
export const patron = (texto: string) => new RegExp(`(^|[^a-z])(?:${texto})(?![a-z])`, "gi");
export const tiene = (texto: string, busca: RegExp) => texto.search(busca) >= 0;

const CORTE = /[,.;:!\n]|(?:^|\s)(?:but|though|although|because|cuz|cause|then)(?=\s)/gi;

// La parte de la oración que está justo antes, sin lo que ya cerró una coma o un "but".
export const antesDe = (texto: string, coincidencia: RegExpMatchArray) =>
  texto
    .slice(0, (coincidencia.index ?? 0) + (coincidencia[1]?.length ?? 0))
    .split(CORTE)
    .at(-1)!
    .trim();
