import { recortar } from "../red/recorte";
import { LARGO_MENSAJE, type FallaDeVoz, type RespuestaDeVoz } from "../red/tipos";
import { interfaz } from "../textos";
import { crear } from "./crear";
import { grabar, type Grabacion } from "./microfono";
import { crearOnda } from "./onda";

// El renglón donde se contesta: el campo, enviar y, si se puede hablar, el micrófono.
// Lo que se dice queda escrito en el campo. Nunca se manda solo: quien juega lo lee antes.

export type Oir = (audio: Blob, corte: AbortSignal) => Promise<RespuestaDeVoz | { falla: FallaDeVoz }>;

export interface Campo {
  // El renglón y, con micrófono, los avisos que van debajo.
  elementos: HTMLElement[];
  entrada: HTMLInputElement;
  // Si se contesta de otra manera, lo que se estaba grabando no cuenta.
  dejarDeOir(): void;
}

export interface AlContestar {
  enviar(mensaje: string): void;
  // Antes de abrir el micrófono.
  hablar(): void;
  // Se terminó el cupo, por hoy o por un rato: tampoco se puede escribir.
  sinIa(falla: SinIa): void;
}

export type SinIa = "sin_ia" | "pausa";
type Aviso = keyof typeof interfaz.voz.avisos;
// Lo que se ve en el botón.
type Dibujo = "listo" | "escuchando" | "pasando" | "no_se_pudo";
const DIBUJOS: Record<Aviso, Dibujo> = {
  listo: "listo",
  leelo: "listo",
  cortado: "listo",
  escuchando: "escuchando",
  oyendo: "escuchando",
  sin_voz: "escuchando",
  pasando: "pasando",
  permiso: "no_se_pudo",
  sin_https: "no_se_pudo",
  sin_microfono: "no_se_pudo",
  no_entendio: "no_se_pudo",
  falla: "no_se_pudo",
  limite: "no_se_pudo",
  voz_agotada: "no_se_pudo",
};

// Lo más que se espera el texto, en milisegundos.
const ESPERA = 20_000;

export function crearCampo(borrador: string, oir: Oir | null, al: AlContestar): Campo {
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
  const enviar = crear("button", { type: "submit", class: "enviar", "aria-label": interfaz.dialogo.enviar });
  const microfono = oir && crearMicrofono(oir, entrada, enviar, al);
  const renglon = crear("form", { class: "escribir" }, entrada, enviar, microfono?.boton ?? null, microfono?.onda ?? null);
  renglon.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const mensaje = entrada.value.trim();
    if (mensaje && !microfono?.ocupado()) al.enviar(mensaje);
  });
  // Dejar apretado Enter no prende y apaga el micrófono, ni manda lo que recién se escribió solo.
  renglon.addEventListener("keydown", (evento) => {
    if (evento.repeat && evento.key === "Enter") evento.preventDefault();
  });
  return { elementos: [renglon, ...(microfono?.avisos ?? [])], entrada, dejarDeOir: () => microfono?.dejar() };
}

function crearMicrofono(oir: Oir, entrada: HTMLInputElement, enviar: HTMLButtonElement, al: AlContestar) {
  const { hablar, terminar, avisos, quedo } = interfaz.voz;
  const boton = crear("button", { type: "button", class: "microfono", "aria-describedby": "aviso-de-voz" });
  // Todos los avisos ocupan el mismo lugar y se ve uno solo: nada se mueve cuando cambian.
  const renglones = Object.entries(avisos).map(
    ([cual, texto]) => [cual, crear("span", cual === "listo" ? { id: "aviso-de-voz" } : {}, texto)] as const,
  );
  const vistos = crear("p", { class: "estado", "aria-hidden": "true" }, ...renglones.map(([, renglon]) => renglon));
  const dicho = crear("p", { class: "solo-lector", role: "status" });

  // Ocupa el lugar del campo mientras se habla.
  const onda = crearOnda();

  let grabacion: Grabacion | null = null;
  let corte: AbortController | null = null;

  const mostrar = (aviso: Aviso, antes = "") => {
    const dibujo = DIBUJOS[aviso];
    const ocupado = dibujo === "escuchando" || dibujo === "pasando";
    boton.setAttribute("data-dibujo", dibujo);
    boton.setAttribute("aria-label", dibujo === "escuchando" ? terminar : dibujo === "pasando" ? avisos.pasando : hablar);
    entrada.readOnly = ocupado;
    enviar.disabled = ocupado;
    if (!ocupado) onda.quitar();
    else if (dibujo === "pasando") onda.frenar();
    for (const [cual, renglon] of renglones) renglon.classList.toggle("visible", cual === aviso);
    // Que ya oye no se dice en voz alta: taparía a quien está hablando.
    dicho.textContent = aviso === "listo" || aviso === "oyendo" ? "" : `${antes} ${avisos[aviso]}`.trim();
  };

  const dejar = () => {
    if (!grabacion && !corte) return;
    grabacion?.cancelar();
    corte?.abort();
    grabacion = corte = null;
    window.removeEventListener("keydown", alApretar);
    mostrar("listo");
  };
  const alApretar = (evento: KeyboardEvent) => {
    if (evento.key === "Escape") dejar();
  };

  const escuchar = async () => {
    al.hablar();
    // Con el foco acá se cierra el teclado del celular, que taparía los avisos, y Enter termina de hablar.
    boton.focus({ preventScroll: true });
    window.addEventListener("keydown", alApretar);
    const esta = (grabacion = grabar(() => {
      mostrar("escuchando");
      onda.empezar(esta.volumen, (oye) => mostrar(oye ? "oyendo" : "sin_voz"));
    }));
    const audio = await esta.audio;
    // La dejaron, o empezaron otra.
    if (grabacion !== esta) return;
    grabacion = null;
    if (audio === null || typeof audio === "string") return terminarCon(audio ?? "listo");

    mostrar("pasando");
    const este = (corte = new AbortController());
    const tope = setTimeout(() => este.abort(), ESPERA);
    const respuesta = await oir(audio, este.signal);
    clearTimeout(tope);
    if (corte !== este) return;
    corte = null;
    if (!("falla" in respuesta)) return escribir(respuesta);
    if (respuesta.falla === "sin_ia" || respuesta.falla === "pausa") {
      terminarCon("listo");
      return al.sinIa(respuesta.falla);
    }
    terminarCon(respuesta.falla === "pedido" ? "falla" : respuesta.falla);
  };

  const terminarCon = (aviso: Aviso, antes?: string) => {
    window.removeEventListener("keydown", alApretar);
    mostrar(aviso, antes);
  };

  // Se suma a lo que ya estaba escrito.
  const escribir = ({ texto, cortado }: RespuestaDeVoz) => {
    const junto = recortar([entrada.value.trim(), texto].filter(Boolean).join(" "));
    entrada.value = junto.texto;
    terminarCon(cortado || junto.cortado ? "cortado" : "leelo", quedo(junto.texto));
    // En un celular se abriría el teclado y taparía lo demás.
    if (window.matchMedia("(pointer: fine)").matches) entrada.focus({ preventScroll: true });
  };

  boton.addEventListener("click", () => {
    if (corte) return;
    if (grabacion) grabacion.terminar();
    else void escuchar();
  });
  mostrar("listo");
  return { boton, onda: onda.elemento, avisos: [vistos, dicho], dejar, ocupado: () => grabacion !== null || corte !== null };
}
