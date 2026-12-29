import { interfaz } from "../textos";
import { crear } from "./crear";

// Quién hizo el juego. El nombre lleva a su página, donde está cómo contactarlo.
export function crearFirma(): HTMLElement {
  const { antes, nombre, despues, link } = interfaz.inicio.autor;
  return crear("p", { class: "firma" }, antes, crear("a", { href: link }, nombre), despues);
}
