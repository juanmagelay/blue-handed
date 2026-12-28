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

export function boton(texto: string, clase: string, alTocar: () => void): HTMLButtonElement {
  const elemento = crear("button", { type: "button", class: clase }, texto);
  elemento.addEventListener("click", alTocar);
  return elemento;
}
