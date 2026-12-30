import type { Habla } from "../habla";
import { fonemas, SONIDOS } from "./fonemas";
import { MANERAS } from "./maneras";

// En español alcanza con las letras para saber cómo se pronuncia, así que no usa diccionario.
export const habla: Habla = {
  sonidos: SONIDOS,
  maneras: MANERAS,
  primera: "Decime, Juli.",
  pronunciar: async () => fonemas,
};
