import type { Final, Partida } from "../reglas/tipos";
import { finales, interfaz } from "../textos";
import { crear } from "./crear";
import { describir, type Reaccion } from "./guion";

export type Lugar = "inicio" | "aula" | "pasillo" | "despacho" | "detenido";

export interface Escena {
  elemento: HTMLElement;
  // Cambia de lugar. El título solo se ve si se pide.
  ir(lugar: Lugar, titulo: string, opciones?: { visible?: boolean; contenido?: HTMLElement[] }): void;
  // Deja el escritorio como está en la partida.
  acomodar(partida: Partida): void;
  // Muestra qué se entendió de la última respuesta.
  reaccionar(reaccion: Reaccion | null): void;
  // Norma abre las libretas que correspondan y se ve cómo salió.
  terminar(titulo: string, final: Final): void;
}

// Todo lo que está por encima del diálogo.
export function crearEscena(): Escena {
  const elemento = crear("div", { class: "escena" });
  const entendido = crear("p", { class: "entendido", "aria-live": "polite" });
  let encabezado = crear("h1");
  let mesa = crear("div");

  const poner = (nueva: HTMLDivElement) => {
    mesa.replaceWith(nueva);
    mesa = nueva;
  };

  return {
    elemento,

    ir(lugar, titulo, { visible = false, contenido = [] } = {}) {
      elemento.setAttribute("data-lugar", lugar);
      entendido.replaceChildren();
      mesa = crear("div");
      encabezado = crear("h1", { tabindex: "-1", ...(visible ? {} : { class: "solo-lector" }) }, titulo);
      elemento.replaceChildren(encabezado, ...(lugar === "despacho" ? [entendido, mesa] : contenido));
    },

    acomodar(partida) {
      poner(escritorio(partida));
    },

    reaccionar(reaccion) {
      if (!reaccion) return entendido.replaceChildren();
      const { confianza, amistad } = reaccion.medidas;
      const caen = [describir("norma", confianza.cambio), describir("bruno", amistad.cambio)];
      entendido.replaceChildren(
        `${interfaz.signos.entendido} ${reaccion.entendido}`,
        // Quien mira lo ve en los indicadores.
        crear("span", { class: "solo-lector" }, `. ${caen.join(". ")}.`),
      );
    },

    terminar(titulo, final) {
      entendido.replaceChildren();
      encabezado.textContent = titulo;
      encabezado.setAttribute("class", final.libretas.juli ? "resultado perdiste" : "resultado ganaste");
      poner(escritorioFinal(final));
    },
  };
}

const textos = interfaz.escritorio;
const duenos = { juli: textos.tuLibreta, bruno: textos.libretaDeBruno };
type Dueno = keyof typeof duenos;

const etiqueta = (dueno: Dueno) => crear("span", { class: "etiqueta" }, interfaz.personajes[dueno]);

function mesaCon(clase: string, ...cosas: HTMLElement[]): HTMLDivElement {
  return crear(
    "div",
    { class: `escritorio${clase}` },
    crear("ul", { role: "list", "aria-label": textos.titulo }, ...cosas),
  );
}

function cerrada(dueno: Dueno, conMano = false): HTMLElement {
  return crear(
    "li",
    { class: `libreta libreta-${dueno}${conMano ? " con-mano" : ""}` },
    crear("span", { class: "solo-lector" }, `${duenos[dueno]} ${conMano ? textos.conMano : textos.cerrada}`),
    crear("span", { class: "tapa", "aria-hidden": "true" }, etiqueta(dueno)),
  );
}

// La tapa gira y deja a la vista la hoja con la nota. El nombre pasa al lado de adentro.
function abierta(dueno: Dueno, nota: string): HTMLElement {
  return crear(
    "li",
    { class: `libreta libreta-${dueno} abierta` },
    crear("span", { class: "solo-lector" }, `${duenos[dueno]} ${textos.abierta}`),
    crear("p", { class: "hoja", "data-de": interfaz.personajes[dueno] }, crear("span", { class: "nota" }, nota)),
    crear(
      "span",
      { class: "giro", "aria-hidden": "true" },
      crear("span", { class: "tapa" }, etiqueta(dueno)),
      crear("span", { class: "tapa dorso" }, etiqueta(dueno)),
    ),
  );
}

function lapicera(destapada: boolean): HTMLElement {
  return crear(
    "li",
    { class: `lapicera${destapada ? " destapada" : ""}` },
    crear("span", { class: "solo-lector" }, `${textos.lapicera} ${destapada ? textos.destapada : textos.tapada}`),
  );
}

// Las libretas y la lapicera también cuentan cómo viene la charla.
const escritorio = (partida: Partida) =>
  mesaCon("", cerrada("juli", partida.oportunidad === "abierta"), lapicera(partida.lapiceraDestapada), cerrada("bruno"));

const escritorioFinal = ({ libretas: { juli, bruno } }: Final) =>
  mesaCon(
    juli || bruno ? " con-notas" : "",
    juli ? abierta("juli", finales.notasDeJuli[juli]) : cerrada("juli"),
    lapicera(Boolean(juli || bruno)),
    bruno ? abierta("bruno", finales.notasDeBruno[bruno]) : cerrada("bruno"),
  );
