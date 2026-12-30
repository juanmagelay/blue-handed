import { lectorDe } from "./lector";
import type { Textos } from "./tipos";
import type { Lector } from "../reglas/tipos";

// Los textos de la página, que es una por idioma. Cada una elige el suyo una sola vez, antes de empezar, y no baja el otro.
// El servidor atiende a los dos idiomas a la vez, así que no puede usar este archivo: los busca en "./todos" con cada pedido.

export let charla: Textos["charla"];
export let cinematica: Textos["cinematica"];
export let finales: Textos["finales"];
export let interfaz: Textos["interfaz"];
export let lengua: Textos["lengua"];
export let sugeridas: Textos["sugeridas"];
export let lector: Lector;

export function hablarEn(textos: Textos): void {
  ({ charla, cinematica, finales, interfaz, lengua, sugeridas } = textos);
  lector = lectorDe(textos.lengua.idioma);
}
