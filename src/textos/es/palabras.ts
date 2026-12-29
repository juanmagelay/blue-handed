// Herramientas para buscar palabras en lo que escribe Juli.

export const LETRA = "a-záéíóúüñ";

// Arma un patrón que solo coincide con palabras enteras. El grupo 1 es lo que hay justo antes.
export const patron = (texto: string) => new RegExp(`(^|[^${LETRA}])(?:${texto})(?![${LETRA}])`, "gi");
export const tiene = (texto: string, busca: RegExp) => texto.search(busca) >= 0;

const CORTE = /[,.;:!¡\n]|(?:^|\s)(?:pero|aunque|sino|igual|porque|entonces)(?=\s)/gi;

// La parte de la oración que está justo antes, sin lo que ya cerró una coma o un "pero".
export const antesDe = (texto: string, coincidencia: RegExpMatchArray) =>
  texto
    .slice(0, (coincidencia.index ?? 0) + (coincidencia[1]?.length ?? 0))
    .split(CORTE)
    .at(-1)!
    .trim();

export const NOMBRA_A_BRUNO = patron("bruno|él");
