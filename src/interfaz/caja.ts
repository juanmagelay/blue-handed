import type { IdSugerida } from "../reglas/sugeridas";
import { LARGO_MENSAJE } from "../red/tipos";
import { interfaz, sugeridas } from "../textos";
import { boton, crear } from "./crear";
import type { Escena } from "./escena";
import { letrasDichas, partir, porPartes, RELOJ, tiempoDeHabla, type Pagina } from "./guion";
import { crearSonido } from "./sonido";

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
  // Muestra la pregunta y, cuando Norma termina de decirla, el chat para contestar.
  preguntar(pregunta: Pagina, opciones: OpcionesDePregunta): Promise<Eleccion>;
  // Muestra un solo botón, con un texto arriba si hace falta.
  ofrecer(textos: { linea?: string; aviso?: string; boton: string }): Promise<void>;
  // Muestra un texto mientras se espera a la IA.
  esperar(texto: string): void;
  // No deja nada para leer ni para tocar.
  vaciar(): void;
}

// Cada cuánto se oye una sílaba mientras se escribe lo que dice alguien, en milisegundos.
const SILABA = 130;

// La escena acompaña cada página que se muestra.
export function crearCaja(escena: Pick<Escena, "seguir" | "callar">): Caja {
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

  // El primer toque termina de escribir lo que se está diciendo. El siguiente pasa la página.
  let completar: (() => void) | null = null;
  let pasar: (() => void) | null = null;
  const sonido = crearSonido();
  dialogo.addEventListener("click", () => (completar ?? pasar)?.());
  // Dejar apretada una tecla no saltea la charla.
  dialogo.addEventListener("keydown", (evento) => {
    if (evento.repeat && evento.key === "Enter") evento.preventDefault();
  });

  const entra = medidor(elemento, dialogo, linea);

  // Escribe en el pizarrón. El texto siempre entra: lo que sobra va a otra página.
  // Lo que dice alguien aparece de a poco, con su nombre arriba. Termina cuando está todo escrito.
  const decir = async (pagina: Pagina): Promise<void> => {
    const { de, texto, seVe } = pagina;
    escena.seguir(pagina);
    if (de === "narracion") return linea.replaceChildren(crear("p", {}, texto));
    // El lector de pantalla recibe el texto entero, una sola vez. Lo que falta ya ocupa su lugar,
    // así la caja no cambia de tamaño y las palabras no saltan de renglón.
    const dicho = crear("span");
    const falta = crear("span", { class: "falta" });
    linea.replaceChildren(
      crear("p", { class: "nombre" }, interfaz.personajes[de]),
      crear("p", {}, crear("span", { class: "solo-lector" }, texto), crear("span", { "aria-hidden": "true" }, dicho, falta)),
      ...(seVe ? [crear("p", { class: "solo-lector" }, seVe)] : []),
    );
    const mostrar = (letras: number) => {
      dicho.textContent = texto.slice(0, letras);
      falta.textContent = texto.slice(letras);
    };
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      dialogo.classList.add("escribiendo");
      await new Promise<void>((listo) => {
        completar = listo;
        const desde = performance.now();
        let silabas = 0;
        const seguir = () => {
          if (completar !== listo) return;
          const pasaron = performance.now() - desde;
          const letras = letrasDichas(texto, pasaron);
          mostrar(letras);
          // En los espacios y los signos se calla.
          if (pasaron >= silabas * SILABA && /\p{L}/u.test(texto[letras - 1] ?? "")) {
            silabas = Math.floor(pasaron / SILABA) + 1;
            sonido.sonar(`voz_${de}`);
          }
          if (pasaron < tiempoDeHabla(texto)) requestAnimationFrame(seguir);
          else listo();
        };
        seguir();
      });
      completar = null;
      dialogo.classList.remove("escribiendo");
    }
    mostrar(texto.length);
    escena.callar();
  };

  // Cambia lo que hay debajo. En pantallas chicas, tiene que quedar a la vista.
  const poner = (...contenido: HTMLElement[]) => {
    respuestas.classList.remove("en-espera");
    respuestas.replaceChildren(...contenido);
    (contenido.length ? respuestas : dialogo).scrollIntoView({ block: "nearest" });
  };

  // Si después viene una pregunta, la última página no espera a que la pasen.
  const leer = async (paginas: readonly Pagina[], sigue = false) => {
    if (!paginas.length) return;
    dialogo.classList.remove("vacio");
    const seguir = crear("button", { type: "button", class: "seguir", "aria-label": interfaz.dialogo.seguir });
    pie.replaceChildren(seguir);
    poner();
    for (const pagina of paginas) {
      const partes = porPartes(pagina, partir(pagina.texto, entra()));
      for (const [i, parte] of partes.entries()) {
        const escrito = decir(parte);
        // El foco se queda en el mismo botón: se puede leer todo con Enter.
        seguir.focus({ preventScroll: true });
        await escrito;
        if (sigue && pagina === paginas.at(-1) && i === partes.length - 1) break;
        await new Promise<void>((listo) => (pasar = listo));
        pasar = null;
        sonido.sonar("pasa");
      }
    }
    pie.replaceChildren();
  };

  return {
    elemento,
    leer: (paginas) => leer(paginas),

    async preguntar(pregunta, { sugeridas: ids, escribir, borrador }) {
      await leer([pregunta], true);
      return new Promise((listo) => {
        const elegir = (eleccion: Eleccion) => {
          sonido.sonar("elige");
          listo(eleccion);
        };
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
        const opcion = boton(nombre, "principal", () => {
          sonido.sonar("elige");
          listo();
        });
        // Sin nada que leer, el botón va solo.
        poner(
          aviso
            ? crear("div", { class: "caja chat" }, crear("p", { class: "aviso" }, aviso), opcion)
            : crear("div", { class: "solo" }, opcion),
        );
      });
    },

    vaciar() {
      linea.replaceChildren();
      dialogo.classList.add("vacio");
      pie.replaceChildren();
      poner();
    },

    esperar(texto) {
      void decir({ de: "narracion", texto, mira: "norma", suena: RELOJ });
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
