// Cómo se reconoce que Norma le quita valor a lo que acaba de contar Juli: "That doesn't help", "It doesn't explain the mess".
// Ante la duda dice que sí: el juego pone otra reacción escrita, que nunca está de más.

const NO_VALE = "explain|explanation|help|enough|tell me|prove|proof|convinc|chang|answer|add up|make sense|matter|useful|use to me|excus|believ|buy|interested|the same";

export const desprecia = (texto: string): boolean =>
  new RegExp(`(?:n['’]t|\\b(?:not|hardly|never|barely|cannot))\\s+(?:[^\\s.!?]+\\s+){0,3}(?:${NO_VALE})`, "i").test(texto) ||
  /\buseless\b|\bno (?:use|help|excuse|explanation|answer|proof)\b|\b(?:need|requires?|takes?) more than\b|\bexplains (?:nothing|very little|little)\b/i.test(texto);
