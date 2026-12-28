import type { IdSugerida } from "../reglas/sugeridas";
import { LARGO_MENSAJE } from "../red/tipos";
import { interfaz, sugeridas } from "../textos";
import { boton, crear } from "./crear";
import { partir, type Pagina } from "./guion";

export type Eleccion = { sugerida: IdSugerida } | { mensaje: string };

export interface OpcionesDePregunta {
  sugeridas: readonly IdSugerida[];
  // Si se puede escribir, y lo que ya estaba escrito si hubo que repetir.
  escribir: boolean;
  borrador: string;
}

export interface Caja {
  // El diálogo, y debajo el lugar donde se contesta.
  elemento: HTMLElement;
  // Muestra las páginas de a una y espera a que quien juega pase cada una.
  leer(paginas: readonly Pagina[]): Promise<void>;
  // Muestra la pregunta y, debajo, el chat para contestar.
  preguntar(pregunta: Pagina, opciones: OpcionesDePregunta): Promise<Eleccion>;
  // Muestra un solo botón, con un texto arriba si hace falta.
  ofrecer(textos: { linea?: string; aviso?: string; boton: string }): Promise<void>;
  // Muestra un texto mientras se espera a la IA.
  esperar(texto: string): void;
}

// Avisa cada página que muestra, para que la escena la acompañe.
export function crearCaja(alDecir: (pagina: Pagina) => void): Caja {
  const linea = crear("div", { class: "linea", "aria-live": "polite" });
  const pie = crear("div", { class: "pie" });
  const dialogo = crear(
    "section",
    { class: "caja dialogo", "aria-label": interfaz.dialogo.nombre, tabindex: "-1" },
    linea,
    pie,
  );
  const respuestas = crear("div", { class: "respuestas" });
  // Las dos cajas toman el ancho del texto más largo y quedan centradas.
  const elemento = crear("div", { class: "charla" }, crear("div", { class: "cajas" }, dialogo, respuestas));

  // Solo hay algo para pasar mientras se lee.
  let pasar: (() => void) | null = null;
  dialogo.addEventListener("click", () => pasar?.());
  // Dejar apretada una tecla no saltea la charla.
  dialogo.addEventListener("keydown", (evento) => {
    if (evento.repeat && evento.key === "Enter") evento.preventDefault();
  });

  const entra = medidor(elemento, dialogo, linea);

  // Escribe en el pizarrón. El texto siempre entra: lo que sobra va a otra página.
  const decir = (pagina: Pagina) => {
    const { de, texto } = pagina;
    alDecir(pagina);
    linea.replaceChildren(
      ...(de === "norma" ? [crear("p", { class: "nombre" }, interfaz.personajes.norma)] : []),
      crear("p", {}, texto),
    );
  };

  // Cambia lo que hay debajo. En pantallas chicas, tiene que quedar a la vista.
  const poner = (...contenido: HTMLElement[]) => {
    respuestas.classList.remove("en-espera");
    respuestas.replaceChildren(...contenido);
    (contenido.length ? respuestas : dialogo).scrollIntoView({ block: "nearest" });
  };

  const leer = async (paginas: readonly Pagina[]) => {
    if (!paginas.length) return;
    dialogo.classList.remove("vacio");
    const seguir = crear("button", { type: "button", class: "seguir", "aria-label": interfaz.dialogo.seguir });
    pie.replaceChildren(seguir);
    poner();
    for (const pagina of paginas) {
      for (const texto of partir(pagina.texto, entra())) {
        decir({ ...pagina, texto });
        // El foco se queda en el mismo botón: se puede leer todo con Enter.
        seguir.focus({ preventScroll: true });
        await new Promise<void>((listo) => (pasar = listo));
        pasar = null;
      }
    }
    pie.replaceChildren();
  };

  return {
    elemento,
    leer,

    async preguntar(pregunta, { sugeridas: ids, escribir, borrador }) {
      const partes = partir(pregunta.texto, entra());
      await leer(partes.slice(0, -1).map((texto) => ({ ...pregunta, texto })));
      // Si venía esperando a la IA, la espera terminó.
      pie.replaceChildren();
      decir({ ...pregunta, texto: partes.at(-1) ?? pregunta.texto });

      return new Promise((elegir) => {
        const sugerencias = ids.map((id) => boton(sugeridas[id].juli, "sugerencia", () => elegir({ sugerida: id })));
        const campo = escribir ? crearCampo(borrador, (mensaje) => elegir({ mensaje })) : null;
        const chat = crear(
          "div",
          { class: "caja chat", role: "group", "aria-label": interfaz.dialogo.respuestas, tabindex: "-1" },
          crear("div", { class: "sugerencias" }, ...sugerencias),
          campo?.elemento ?? null,
        );
        moverConFlechas(chat, sugerencias, campo?.entrada ?? null);
        poner(chat);
        // Con teclado, el cursor queda listo para escribir. En un celular abriría el teclado
        // en pantalla y taparía las sugerencias, así que ahí se espera a que toque el campo.
        const conTeclado = window.matchMedia("(pointer: fine)").matches;
        (campo && (conTeclado || borrador) ? campo.entrada : chat).focus({ preventScroll: true });
      });
    },

    ofrecer({ linea: texto, aviso, boton: nombre }) {
      linea.replaceChildren(...(texto ? [crear("p", {}, texto)] : []));
      dialogo.classList.toggle("vacio", !texto);
      pie.replaceChildren();
      return new Promise((listo) => {
        const opcion = boton(nombre, "principal", listo);
        // Sin nada que leer, el botón va solo.
        poner(
          aviso
            ? crear("div", { class: "caja chat" }, crear("p", { class: "aviso" }, aviso), opcion)
            : crear("div", { class: "solo" }, opcion),
        );
      });
    },

    esperar(texto) {
      decir({ de: "narracion", texto, mira: "norma" });
      pie.replaceChildren(crear("span", { class: "esperando", "aria-hidden": "true" }));
      // El chat queda donde estaba, pero no se puede usar.
      respuestas.classList.add("en-espera");
      for (const control of respuestas.querySelectorAll("button, input")) control.setAttribute("disabled", "");
      dialogo.focus({ preventScroll: true });
    },
  };
}

// Dice si un texto entra en los renglones de la caja, con el tamaño que tiene ahora.
function medidor(charla: HTMLElement, dialogo: HTMLElement, linea: HTMLElement): () => (texto: string) => boolean {
  const lienzo = document.createElement("canvas").getContext("2d");
  return () => {
    const estilo = getComputedStyle(linea);
    const renglones = Number(estilo.getPropertyValue("--renglones")) || 2;
    // La caja se ajusta al texto, así que se mide hasta dónde puede crecer.
    const ancho = charla.clientWidth - (dialogo.offsetWidth - linea.clientWidth) - 1;
    if (!lienzo || ancho <= 0) return (texto) => texto.length <= 120;
    lienzo.font = `${estilo.fontSize} ${estilo.fontFamily}`;
    const medir = (texto: string) => lienzo.measureText(texto).width;
    return (texto) => {
      let usados = 1;
      let renglon = "";
      for (const palabra of texto.split(" ")) {
        const junto = renglon ? `${renglon} ${palabra}` : palabra;
        if (medir(junto) <= ancho) renglon = junto;
        else {
          usados += 1;
          renglon = palabra;
        }
      }
      return usados <= renglones;
    };
  };
}

function crearCampo(borrador: string, alEnviar: (mensaje: string) => void) {
  const entrada = crear("input", {
    type: "text",
    name: "mensaje",
    maxlength: String(LARGO_MENSAJE),
    autocomplete: "off",
    enterkeyhint: "send",
    placeholder: interfaz.dialogo.escribir,
    "aria-label": interfaz.dialogo.escribir,
  });
  entrada.value = borrador;
  const elemento = crear(
    "form",
    { class: "escribir" },
    entrada,
    crear("button", { type: "submit", class: "enviar", "aria-label": interfaz.dialogo.enviar }),
  );
  elemento.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const mensaje = entrada.value.trim();
    if (mensaje) alEnviar(mensaje);
  });
  return { elemento, entrada };
}

// Las flechas recorren las sugerencias. En el campo, izquierda y derecha mueven el cursor del texto.
function moverConFlechas(chat: HTMLElement, sugerencias: readonly HTMLElement[], entrada: HTMLElement | null): void {
  const paradas = entrada ? [...sugerencias, entrada] : sugerencias;
  chat.addEventListener("keydown", (evento) => {
    const escribiendo = document.activeElement === entrada;
    const paso =
      evento.key === "ArrowDown" || (evento.key === "ArrowRight" && !escribiendo)
        ? 1
        : evento.key === "ArrowUp" || (evento.key === "ArrowLeft" && !escribiendo)
          ? -1
          : 0;
    if (!paso) return;
    evento.preventDefault();
    const actual = paradas.indexOf(document.activeElement as HTMLElement);
    const siguiente = actual < 0 ? (paso > 0 ? 0 : -1) : (actual + paso) % paradas.length;
    paradas.at(siguiente)?.focus();
  });
}
