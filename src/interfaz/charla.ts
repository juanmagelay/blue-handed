import { jugar } from "../reglas/partida";
import { lecturaSugerida, sugeridas as opcionesDe, type IdSugerida } from "../reglas/sugeridas";
import type { Partida } from "../reglas/tipos";
import { charla, interfaz, sugeridas } from "../textos";
import { boton, crear, titulo } from "./crear";
import { escritorio } from "./escritorio";
import { contar, type Linea, type Signo } from "./guion";

function dibujarSigno(quien: string, signo: Signo): HTMLElement {
  return crear(
    "span",
    { class: `signo signo-${signo.sentido}` },
    crear("span", { "aria-hidden": "true" }, `${quien} `, crear("b", {}, signo.simbolo)),
    crear("span", { class: "solo-lector" }, `${signo.descripcion}. `),
  );
}

function dibujarLinea(linea: Linea): HTMLElement {
  if (linea.de === "narracion") return crear("p", { class: "linea narracion" }, linea.texto);
  if (linea.de === "signos") {
    return crear(
      "p",
      { class: "linea signos" },
      crear("span", {}, `${interfaz.signos.entendido} ${linea.entendido}. `),
      dibujarSigno(interfaz.personajes.norma, linea.norma),
      dibujarSigno(interfaz.personajes.bruno, linea.bruno),
    );
  }
  return crear(
    "p",
    { class: `linea dice dice-${linea.de}` },
    crear("strong", { class: "quien" }, interfaz.personajes[linea.de]),
    crear("span", { class: "solo-lector" }, ": "),
    crear("span", { class: "texto" }, linea.texto),
  );
}

// La charla con Norma. Avisa cuando la partida termina y quien juega quiere ver el final.
export function pantallaDeCharla(inicial: Partida, alTerminar: (partida: Partida) => void): HTMLElement {
  let partida = inicial;
  let mesa = escritorio(partida);

  // Lo que se agrega acá lo lee solo el lector de pantalla.
  const historia = crear("div", { class: "historia", role: "log", "aria-label": interfaz.despacho.charla });
  const pregunta = crear("h2", { id: "que-decis" }, interfaz.despacho.respuestas);
  const botones = crear("div", { class: "botones" });
  const respuestas = crear(
    "div",
    { class: "respuestas", role: "group", "aria-labelledby": "que-decis", tabindex: "-1" },
    pregunta,
    botones,
  );

  const agregar = (lineas: Linea[]): HTMLElement => {
    const turno = crear("div", { class: "turno" }, ...lineas.map(dibujarLinea));
    historia.append(turno);
    return turno;
  };

  const ofrecer = () => {
    botones.replaceChildren(
      ...opcionesDe(partida).map((id) => boton(sugeridas[id].juli, () => responder(id), "boton opcion")),
    );
  };

  function responder(id: IdSugerida): void {
    const { juli, norma = "" } = sugeridas[id];
    const { partida: nueva, sucesos } = jugar(partida, lecturaSugerida(id));
    partida = nueva;
    // Un daño real corta todo en el acto, sin pasos intermedios.
    if (partida.final?.id === "riesgo") return alTerminar(partida);

    const turno = agregar([{ de: "juli", texto: juli }, ...contar(sucesos, partida.bruno, norma)]);
    if (partida.final) {
      // La charla queda a la vista hasta que quien juega decide seguir.
      pregunta.textContent = interfaz.despacho.termino;
      botones.replaceChildren(boton(interfaz.despacho.verFinal, () => alTerminar(partida)));
    } else {
      const nuevaMesa = escritorio(partida);
      mesa.replaceWith(nuevaMesa);
      mesa = nuevaMesa;
      ofrecer();
    }
    // El foco va al grupo y no a un botón: así un Enter de más no contesta solo.
    respuestas.focus({ preventScroll: true });
    acomodar(turno, respuestas);
  }

  agregar([
    { de: "narracion", texto: charla.entrada },
    ...charla.apertura.map((texto): Linea => ({ de: "norma", texto })),
    { de: "narracion", texto: charla.silueta[partida.bruno] },
  ]);
  ofrecer();

  return crear(
    "div",
    { class: "pantalla despacho" },
    titulo(interfaz.despacho.titulo),
    mesa,
    crear("div", { class: "charla" }, historia, respuestas),
  );
}

// Muestra el turno nuevo y las respuestas. Si no entran juntos, manda el principio del turno.
function acomodar(turno: HTMLElement, respuestas: HTMLElement): void {
  const alto = respuestas.getBoundingClientRect().bottom - turno.getBoundingClientRect().top;
  if (alto > window.innerHeight) turno.scrollIntoView({ block: "start" });
  else respuestas.scrollIntoView({ block: "end" });
}
