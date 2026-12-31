// Cómo se reconoce que Norma le quita valor a lo que acaba de contar Juli: "No me sirve", "Eso no explica la mancha".
// Ante la duda dice que sí: el juego pone otra reacción escrita, que nunca está de más.

const NO_VALE = "sirv|alcanz|explic|aclar|ayud|convenc|cierr|respond|contest|prueb|justific|cre[oa]\\b|bast[ae]|sum[ae]\\b|sufici|excus|respuesta|dice (?:nada|mucho)|cambia (?:nada|mucho)|importa";

export const desprecia = (texto: string): boolean =>
  new RegExp(`(?<![\\p{L}])no (?:[^\\s.!?]+ ){0,2}(?:${NO_VALE})`, "iu").test(texto) ||
  /sin explicar|in[uú]til|(?:^|\s)poco (?:me )?(?:sirve|ayuda|explica|importa)|sirve de (?:poco|nada)|excusa|ambigu|m[aá]s dudas|cuesta creer/i.test(texto);
