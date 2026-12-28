import type { Final, Partida } from "../reglas/tipos";
import { finales, interfaz } from "../textos";
import { crear } from "./crear";
import { describir, tensionDe, type Reaccion, type Tension } from "./guion";

export type Lugar = "inicio" | "aula" | "pasillo" | "despacho" | "detenido";

export interface Escena {
  elemento: HTMLElement;
  // Cambia de lugar. El título solo se ve si se pide.
  ir(lugar: Lugar, titulo: string, opciones?: { visible?: boolean; contenido?: HTMLElement[] }): void;
  // Deja el escritorio y la luz como están en la partida.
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
  let tension: Tension = 0;

  const poner = (nueva: HTMLDivElement) => {
    mesa.replaceWith(nueva);
    mesa = nueva;
  };
  const oscurecer = (nueva: Tension) => {
    tension = nueva;
    elemento.setAttribute("data-tension", String(nueva));
  };

  return {
    elemento,

    ir(lugar, titulo, { visible = false, contenido = [] } = {}) {
      elemento.setAttribute("data-lugar", lugar);
      oscurecer(0);
      entendido.replaceChildren();
      mesa = crear("div");
      encabezado = crear("h1", { tabindex: "-1", ...(visible ? {} : { class: "solo-lector" }) }, titulo);
      elemento.replaceChildren(encabezado, ...(lugar === "despacho" ? [entendido, mesa] : contenido));
    },

    acomodar(partida) {
      oscurecer(tensionDe(partida, tension));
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
      oscurecer(final.libretas.juli ? 3 : 0);
      poner(escritorioFinal(final));
    },
  };
}

const textos = interfaz.escritorio;
const duenos = { juli: textos.tuLibreta, bruno: textos.libretaDeBruno };
type Dueno = keyof typeof duenos;

function mesaCon(clase: string, ...cosas: HTMLElement[]): HTMLDivElement {
  return crear(
    "div",
    { class: `escritorio${clase}` },
    crear("ul", { role: "list", "aria-label": textos.titulo }, ...cosas),
  );
}

const cerrada = (dueno: Dueno, conMano = false) =>
  crear(
    "li",
    { class: `cuaderno ${dueno}${conMano ? " con-mano" : ""}` },
    crear("span", { class: "solo-lector" }, `${duenos[dueno]} ${conMano ? textos.conMano : textos.cerrada}`),
  );

// El cuaderno se abre cuadro por cuadro y la nota se escribe sobre la hoja.
const abierta = (dueno: Dueno, nota: string) =>
  crear(
    "li",
    { class: `abierto ${dueno}` },
    crear("span", { class: "solo-lector" }, `${duenos[dueno]} ${textos.abierta}`),
    crear("p", { class: "hoja" }, crear("span", { class: "nota" }, nota)),
  );

const lapicera = (destapada: boolean) =>
  crear(
    "li",
    { class: `lapicera${destapada ? " destapada" : ""}` },
    crear("span", { class: "solo-lector" }, `${textos.lapicera} ${destapada ? textos.destapada : textos.tapada}`),
  );

// Los cuadernos y la lapicera también cuentan cómo viene la charla.
const escritorio = (partida: Partida) =>
  mesaCon("", cerrada("juli", partida.oportunidad === "abierta"), lapicera(partida.lapiceraDestapada), cerrada("bruno"));

const escritorioFinal = ({ libretas: { juli, bruno } }: Final) =>
  mesaCon(
    juli || bruno ? " con-notas" : "",
    juli ? abierta("juli", finales.notasDeJuli[juli]) : cerrada("juli"),
    lapicera(Boolean(juli || bruno)),
    bruno ? abierta("bruno", finales.notasDeBruno[bruno]) : cerrada("bruno"),
  );
