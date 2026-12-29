// Dónde contesta Norma. Se define al armar la página. Mientras se desarrolla, es la misma dirección de la página.
// null quiere decir que se armó sin servidor: se juega con las respuestas sugeridas y sin micrófono.
export const SERVIDOR: string | null = import.meta.env.DEV ? "" : import.meta.env.SERVIDOR || null;

// Lo que llevan todos los pedidos. Nunca van cookies ni desde qué página salen.
export const EN_TODOS = { credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" } as const;
