import { interfaz, lengua } from "../textos";
import { IDIOMAS } from "../textos/idiomas";
import { crear } from "./crear";

// Para elegir el idioma, solo en la primera pantalla. Cada uno es una página aparte, así que son links: no hace falta
// recordar nada ni adivinar qué habla quien juega.

const ANCLA = "#idioma";
const HACIA = { es: "../", en: "en/" };

export interface Selector {
  elemento: HTMLElement;
  // Quien viene de cambiar de idioma sigue parado en el selector, no al principio de la página.
  retomar(): void;
}

export function crearSelector(): Selector {
  const links = IDIOMAS.map(({ idioma, lang, nombre }) => {
    const esEste = idioma === lengua.idioma;
    const link = crear("a", { href: esEste ? ANCLA : HACIA[idioma] + ANCLA, lang, hreflang: lang, "data-idioma": idioma, ...(esEste && { "aria-current": "page" }) }, nombre);
    if (esEste) link.addEventListener("click", (evento) => evento.preventDefault());
    return link;
  });
  return {
    elemento: crear("nav", { class: "idioma", "aria-label": interfaz.idioma }, ...links),
    retomar() {
      const { hash, pathname, search } = window.location;
      if (hash !== ANCLA) return;
      window.history.replaceState(null, "", pathname + search);
      links.find((link) => link.getAttribute("aria-current"))?.focus();
    },
  };
}
