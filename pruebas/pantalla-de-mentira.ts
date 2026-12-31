// Una página sin navegador: lo justo para armar una pantalla, tocarla y ver qué quedó.

type Oyente = (evento: Record<string, unknown>) => void;

class Oyentes {
  private lista: [tipo: string, hacer: Oyente][] = [];
  addEventListener = (tipo: string, hacer: Oyente) => void this.lista.push([tipo, hacer]);
  removeEventListener = (tipo: string, hacer: Oyente) => {
    this.lista = this.lista.filter(([otro, este]) => otro !== tipo || este !== hacer);
  };
  olvidar = () => void (this.lista = []);
  cuantos = (tipo: string) => this.lista.filter(([otro]) => otro === tipo).length;
  // Devuelve si alguien frenó lo que hace el navegador.
  avisar(tipo: string, datos: Record<string, unknown> = {}): boolean {
    let frenado = false;
    for (const [otro, hacer] of [...this.lista]) if (otro === tipo) hacer({ ...datos, preventDefault: () => (frenado = true) });
    return frenado;
  }
}

export class Elemento extends Oyentes {
  hijos: (Elemento | string)[] = [];
  value = "";
  readOnly = false;
  disabled = false;
  hidden = false;
  style = {
    setProperty(this: Record<string, unknown>, nombre: string, valor: string) {
      this[nombre] = valor;
    },
  } as { setProperty(nombre: string, valor: string): void } & Record<string, string>;
  // Lo que mide y cuánto se desplazó, si a la prueba le importa.
  offsetHeight = 0;
  scrollTop = 0;
  scrollIntoView = () => {};
  private atributos = new Map<string, string>();
  constructor(readonly etiqueta: string) {
    super();
  }
  setAttribute = (nombre: string, valor: string) => void this.atributos.set(nombre, valor);
  getAttribute = (nombre: string) => this.atributos.get(nombre) ?? null;
  append = (...hijos: (Elemento | string)[]) => void this.hijos.push(...hijos);
  focus = () => void (pagina.activeElement = this);
  get clases() {
    return (this.getAttribute("class") ?? "").split(" ").filter(Boolean);
  }
  classList = {
    toggle: (clase: string, si: boolean) =>
      this.setAttribute("class", [...this.clases.filter((otra) => otra !== clase), ...(si ? [clase] : [])].join(" ")),
  };
  get textContent(): string {
    return this.hijos.map((hijo) => (typeof hijo === "string" ? hijo : hijo.textContent)).join("");
  }
  set textContent(texto: string) {
    this.hijos = texto ? [texto] : [];
  }
}

export const pagina = Object.assign(new Oyentes(), {
  hidden: false,
  activeElement: null as Elemento | null,
  createElement: (etiqueta: string) => new Elemento(etiqueta),
});
export const ventana = Object.assign(new Oyentes(), {
  // Si se juega con el dedo.
  conDedo: false,
  matchMedia: (pregunta: string) => ({ matches: pregunta.includes("fine") ? !ventana.conDedo : ventana.conDedo }),
});
