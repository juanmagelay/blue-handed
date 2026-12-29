import { interfaz } from "../textos";
import { callar } from "./audio";
import { crear } from "./crear";

// Siempre a mano, en una esquina. Apagado, el parlante aparece tachado.
export function crearBotonDeSonido(): HTMLElement {
  let suena = true;
  const elemento = crear("button", { type: "button", class: "parlante", "aria-label": interfaz.sonido, "aria-pressed": "true" });
  elemento.addEventListener("click", () => {
    suena = !suena;
    callar(!suena);
    elemento.setAttribute("aria-pressed", String(suena));
  });
  // Con el mouse, el foco se queda en el diálogo: se puede seguir con Enter.
  elemento.addEventListener("mousedown", (evento) => evento.preventDefault());
  return elemento;
}
