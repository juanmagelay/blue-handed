type Hijo = Node | string | null;

// Arma un elemento. El texto entra siempre como texto, nunca como HTML.
export function crear<E extends keyof HTMLElementTagNameMap>(
  etiqueta: E,
  atributos: Record<string, string> = {},
  ...hijos: Hijo[]
): HTMLElementTagNameMap[E] {
  const elemento = document.createElement(etiqueta);
  for (const [nombre, valor] of Object.entries(atributos)) elemento.setAttribute(nombre, valor);
  elemento.append(...hijos.filter((hijo) => hijo !== null));
  return elemento;
}

export function boton(texto: string, alTocar: () => void, clase = "boton"): HTMLButtonElement {
  const elemento = crear("button", { type: "button", class: clase }, texto);
  elemento.addEventListener("click", alTocar);
  return elemento;
}

// El título recibe el foco al cambiar de pantalla, para que el lector lo anuncie.
export function titulo(texto: string): HTMLHeadingElement {
  return crear("h1", { tabindex: "-1" }, texto);
}

export function parrafos(textos: readonly string[], clase = ""): HTMLParagraphElement[] {
  return textos.map((texto) => crear("p", clase ? { class: clase } : {}, texto));
}
