import { interfaz } from "../textos";
import { crear } from "./crear";

// Lo que hay que saber antes de "Empezar". A la vista queda lo que nadie se puede perder: que es una IA y que no hay que
// dar datos. Lo demás se despliega hacia arriba, y el botón que lo abre y "Empezar" quedan donde estaban.
export function crearAviso(conVoz: boolean): HTMLElement {
  const { breve, mas, aviso, avisoConVoz } = interfaz.inicio;
  const entero = crear("p", { class: "entero", id: "aviso-entero" }, conVoz ? avisoConVoz : aviso);
  entero.hidden = true;
  const abrir = crear("button", { type: "button", class: "mas", "aria-expanded": "false", "aria-controls": "aviso-entero" }, mas);
  abrir.addEventListener("click", () => {
    const antes = abrir.getBoundingClientRect().top;
    entero.hidden = !entero.hidden;
    abrir.setAttribute("aria-expanded", String(!entero.hidden));
    // Si la página creció, se baja lo mismo.
    window.scrollBy(0, abrir.getBoundingClientRect().top - antes);
  });
  return crear("div", { class: "aviso" }, crear("p", {}, breve), abrir, entero);
}
