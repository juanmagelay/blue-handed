import type { Grupo, Sonidos } from "../habla";

// Los sonidos del inglés, en el orden en que los conoce la voz. Van en el alfabeto fonético.
export const CONSONANTES = "p b t d k ɡ f v θ ð s z ʃ ʒ h m n ŋ l ɹ j w tʃ dʒ ɾ ʔ".split(" ");
export const VOCALES = "ə ɐ ɚ ᵻ ɪ i iː ɛ æ ʌ ɑː ɔ ɔː ʊ uː ɜː eɪ aɪ ɔɪ oʊ aʊ iə oː ɑːɹ ɔːɹ oːɹ ɪɹ ɛɹ ʊɹ aɪɚ aɪə əl n̩".split(" ");
const SIGNOS = [",", ".", "?", "!", ";", ":", '"', "'", "(", ")", "\u2014", "…"];
export const SIMBOLOS = ["<pad>", "<bos>", "<eos>", "<sp>", "<unk>", ...SIGNOS, ...CONSONANTES, ...VOCALES];

const vocales = new Set(VOCALES);
const consonantes = new Set(CONSONANTES);
export const esVocal = (sonido: string | undefined) => vocales.has(sonido!);
export const esSonido = (simbolo: string | undefined) => vocales.has(simbolo!) || consonantes.has(simbolo!);

// Un sonido y su acento: 0 sin acento, 1 el principal, 2 el secundario.
export type Suena = readonly [sonido: string, acento: number];

const ABIERTAS = new Set("m n ŋ l ɹ j w ɾ".split(" "));
const SISEAN = new Set("f θ s ʃ tʃ".split(" "));
// Las que silban con voz, como "v" y "z", van con las que golpean: la voz abajo y el soplo arriba.
const grupoDe = (simbolo: string): Grupo =>
  !esSonido(simbolo) ? "pausa" : esVocal(simbolo) || ABIERTAS.has(simbolo) ? "abierto" : simbolo === "h" ? "aire" : SISEAN.has(simbolo) ? "siseo" : "golpe";

export const SONIDOS: Sonidos = {
  grupos: SIMBOLOS.map(grupoDe),
  esVocal: SIMBOLOS.map(esVocal),
  esPausa: SIMBOLOS.map((simbolo) => grupoDe(simbolo) === "pausa" && simbolo !== "<unk>"),
};
