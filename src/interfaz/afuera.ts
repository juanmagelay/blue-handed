import { interfaz } from "../textos";
import { crear } from "./crear";

// Si alguien mete el juego adentro de otra página, no arranca y ofrece abrirlo en la suya.
// Así nadie puede taparlo con otra cosa para que se toque el micrófono sin querer.
export const estaAdentroDeOtra = (): boolean => window.self !== window.top;

export function mandarAfuera(raiz: HTMLElement): void {
  const { texto, abrir } = interfaz.adentroDeOtra;
  const { origin, pathname } = window.location;
  const link = crear("a", { href: origin + pathname, target: "_blank", rel: "noopener noreferrer" }, abrir);
  raiz.replaceChildren(crear("div", { class: "afuera" }, crear("p", {}, texto), link));
}
