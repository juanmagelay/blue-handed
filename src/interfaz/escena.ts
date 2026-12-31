import { entrar, esEnElAula, ruidosAlEntrar, type Acto, type EnElAula, type Tira } from "../cinematica/entradas";
import type { Final, Partida } from "../reglas/tipos";
import { finales, interfaz } from "../textos";
import { musicaDelResultado, FONDOS, type Ambiente } from "../sonido/mezclas";
import { silenciar } from "./audio";
import { crearCapa } from "./capa";
import { darClase } from "./clase";
import { crear } from "./crear";
import { mezclar } from "./fondo";
import {
  describir,
  gestoDe,
  miradaDe,
  ruidosDelResultado,
  tensionDe,
  type GestoDeManos,
  type Hablante,
  type Mirada,
  type Pagina,
  type Reaccion,
  type Tension,
} from "./guion";
import type { VistaDelAula } from "./proyector";
import { repetir } from "./repeticion";
import { crearSonido } from "./sonido";
import { crearVidrio } from "./vidrio";

export type Lugar = Ambiente;

export interface Escena {
  elemento: HTMLElement;
  // Cambia de lugar. El título solo se ve si se pide.
  ir(lugar: Lugar, titulo: string, opciones?: { visible?: boolean; contenido?: HTMLElement[] }): void;
  // Deja la luz y la cara de Norma como están en la partida. El cambio es el de la confianza.
  acomodar(partida: Partida, cambio?: number): void;
  // Acompaña lo que se está leyendo: mira a quien habla, le mueve la boca hasta que se calla
  // y muestra lo que hace con las manos o a quien entra.
  seguir(pagina: Pagina): void;
  // A quién se le mueve la boca. Con nada, nadie habla.
  hablar(quien: Hablante | null): void;
  // Dice qué se entendió de la última respuesta y hace sonar cómo cayó.
  reaccionar(reaccion: Reaccion | null): void;
  // Norma abre las libretas que correspondan y se ve cómo salió.
  terminar(titulo: string, final: Final): void;
  // A qué altura de la pantalla termina la cara de Norma, en puntos.
  menton(): number;
}

// Todo lo que está por encima del diálogo.
export function crearEscena(): Escena {
  const elemento = crear("div", { class: "escena" });
  // Qué se entendió de cada respuesta. Quien mira lo ve en los indicadores: esto lo dice el lector de pantalla.
  const entendido = crear("p", { class: "solo-lector", "aria-live": "polite" });
  let encabezado = crear("h1");
  let mesa = crear("div");
  // La cara y las manos van aparte, porque se mueven. La cara cuenta lo mismo que los indicadores,
  // y la lapicera y la mano se cuentan también en texto.
  const boca = crear("span", { class: "boca" });
  const norma = crear(
    "div",
    { class: "norma", "aria-hidden": "true" },
    crear("span", { class: "ojos" }),
    boca,
    crear("span", { class: "lapicera" }),
  );
  // Bruno espera del otro lado de la puerta.
  const vidrio = crearVidrio();
  // Las manos de Juli no se quedan en el escritorio: acompañan a la vista.
  const manos = crear(
    "div",
    { class: "manos", "aria-hidden": "true" },
    crear("span", { class: "izquierda" }),
    crear("span", { class: "derecha" }),
  );
  // Los que entran por la puerta, o lo que se repite. Lo que hacen también se cuenta en texto.
  const entrada = crear("div", { class: "entrada", "aria-hidden": "true" });
  let presentes: Tira[] = [];
  let aula: (VistaDelAula & { acto: EnElAula }) | null = null;
  // Norma tiene la lapicera en la mano. Con la otra la destapa, o la apoya en la libreta de Juli.
  let destapada = false;
  let conMano = false;
  let tension: Tension = 0;
  let mirada: Mirada = "escritorio";
  // Lo de esta página se corta al pasarla. Cómo cayó una respuesta se oye entero.
  const momento = crearSonido();
  const aviso = crearSonido();

  const poner = (nueva: HTMLDivElement) => {
    mesa.replaceWith(nueva);
    mesa = nueva;
  };
  const acomodarManos = (nuevas: { destapada?: boolean; conMano?: boolean }) => {
    destapada = nuevas.destapada ?? destapada;
    conMano = nuevas.conMano ?? conMano;
    // Hasta que la destapa por primera vez, está quieta.
    if (destapada || norma.getAttribute("data-lapicera") !== "quieta") {
      norma.setAttribute("data-lapicera", destapada ? "destapada" : "tapada");
    }
    norma.toggleAttribute("data-apoya", conMano);
  };
  const oscurecer = (nueva: Tension) => {
    tension = nueva;
    elemento.setAttribute("data-tension", String(nueva));
  };

  const mirar = (nueva: Mirada) => {
    mirada = nueva;
    elemento.setAttribute("data-mira", nueva);
  };
  const hablar = (quien: Hablante | null) => {
    if (quien) elemento.setAttribute("data-habla", quien);
    else elemento.removeAttribute("data-habla");
    aula?.hablar(quien === "seno");
  };

  const cortar = () => {
    if (!aula) return;
    aula.cortar();
    aula = null;
    entrada.replaceChildren();
  };
  // Un texto largo ocupa varias páginas: la segunda no vuelve a empezar lo que ya se está viendo.
  const actuar = (acto: Acto) => {
    if (esEnElAula(acto)) {
      if (aula) return;
      aula = { acto, ...(acto === "repeticion" ? repetir() : darClase()) };
      entrada.replaceChildren(...(aula.elemento ? [aula.elemento] : []));
      return;
    }
    const capas = entrar(presentes, acto);
    if (entrada.childElementCount && capas.every(({ empieza }) => empieza === null)) return;
    presentes = capas.map(({ tira }) => tira);
    momento.tocar(ruidosAlEntrar(capas));
    entrada.replaceChildren(...capas.map(({ tira, empieza }) => crearCapa(tira, empieza)));
  };

  return {
    elemento,

    ir(lugar, titulo, { visible = false, contenido = [] } = {}) {
      elemento.setAttribute("data-lugar", lugar);
      silenciar(lugar === "detenido");
      mezclar(FONDOS[lugar]);
      oscurecer(0);
      mirar("escritorio");
      hablar(null);
      norma.setAttribute("data-gesto", "seria");
      norma.setAttribute("data-lapicera", "quieta");
      acomodarManos({ destapada: false, conMano: false });
      vidrio.mostrar("quieto");
      momento.apagar();
      cortar();
      entrada.replaceChildren();
      presentes = [];
      entendido.replaceChildren();
      mesa = lugar === "despacho" ? escritorio(destapada, conMano) : crear("div");
      encabezado = crear("h1", { tabindex: "-1", ...(visible ? {} : { class: "solo-lector" }) }, titulo);
      elemento.replaceChildren(encabezado, ...(lugar === "despacho" ? [vidrio.elemento, norma, entrada, entendido, mesa, manos] : contenido));
    },

    acomodar(partida, cambio = 0) {
      oscurecer(tensionDe(partida, tension));
      norma.setAttribute("data-gesto", gestoDe(partida, tension, cambio));
    },

    seguir(pagina) {
      momento.apagar();
      if (pagina.suena) momento.tocar(pagina.suena);
      if (pagina.fondo) mezclar(pagina.fondo);
      mirar(miradaDe(pagina, mirada));
      hablar(pagina.de === "narracion" ? null : pagina.de);
      if (pagina.silueta) vidrio.mostrar(pagina.silueta);
      if (pagina.gesto) {
        acomodarManos(MANOS[pagina.gesto]);
        poner(escritorio(destapada, conMano));
      }
      if (pagina.acto !== aula?.acto) cortar();
      if (pagina.acto) actuar(pagina.acto);
    },

    hablar,

    reaccionar(reaccion) {
      if (!reaccion) return entendido.replaceChildren();
      const { confianza, amistad } = reaccion.medidas;
      if (confianza.cambio) aviso.sonar(confianza.cambio > 0 ? "sube" : "baja");
      const caen = [describir("norma", confianza.cambio), describir("bruno", amistad.cambio)];
      entendido.replaceChildren(`${interfaz.signos.entendido} ${reaccion.entendido}. ${caen.join(". ")}.`);
    },

    terminar(titulo, final) {
      cortar();
      momento.apagar();
      momento.tocar(ruidosDelResultado(final));
      mezclar(musicaDelResultado(Boolean(final.libretas.juli)));
      entendido.replaceChildren();
      encabezado.textContent = titulo;
      encabezado.setAttribute("class", final.libretas.juli ? "resultado perdiste" : "resultado ganaste");
      oscurecer(final.libretas.juli ? 3 : 0);
      mirar("escritorio");
      acomodarManos({ destapada: Boolean(final.libretas.juli || final.libretas.bruno), conMano: false });
      poner(escritorioFinal(final));
    },

    menton() {
      const { bottom, height } = boca.getBoundingClientRect();
      return bottom + height * DE_LA_BOCA_AL_MENTON;
    },
  };
}

// Cuántas veces entra la boca entre ella y el mentón, en los dos dibujos.
const DE_LA_BOCA_AL_MENTON = 0.8;

const MANOS: Record<GestoDeManos, { destapada?: boolean; conMano?: boolean }> = {
  destapa: { destapada: true },
  tapa: { destapada: false },
  apoya_mano: { conMano: true },
  saca_mano: { conMano: false },
};

type Dueno = "juli" | "bruno";
const libretaDe = (dueno: Dueno) => interfaz.escritorio[dueno === "juli" ? "tuLibreta" : "libretaDeBruno"];

function mesaCon(clase: string, ...cosas: HTMLElement[]): HTMLDivElement {
  return crear(
    "div",
    { class: `escritorio${clase}` },
    crear(
      "ul",
      { role: "list", "aria-label": interfaz.escritorio.titulo },
      ...cosas,
      // Están dibujadas en el fondo y en las manos, porque no cambian en toda la charla.
      ...interfaz.escritorio.pruebas.map((texto) => crear("li", { class: "solo-lector" }, texto)),
    ),
  );
}

const cerrada = (dueno: Dueno, conMano = false, destapada = false) =>
  crear(
    "li",
    { class: `cuaderno ${dueno}${conMano ? " con-mano" : ""}${conMano && destapada ? " destapada" : ""}` },
    crear("span", { class: "solo-lector" }, `${libretaDe(dueno)} ${conMano ? interfaz.escritorio.conMano : interfaz.escritorio.cerrada}`),
  );

// El cuaderno se abre cuadro por cuadro y la nota se escribe sobre la hoja.
const abierta = (dueno: Dueno, nota: string) =>
  crear(
    "li",
    { class: `abierto ${dueno}` },
    crear("span", { class: "solo-lector" }, `${libretaDe(dueno)} ${interfaz.escritorio.abierta}`),
    crear("p", { class: "hoja" }, crear("span", { class: "nota" }, nota)),
  );

// Se ve en la mano de Norma.
const lapicera = (destapada: boolean) =>
  crear("li", { class: "solo-lector" }, `${interfaz.escritorio.lapicera} ${destapada ? interfaz.escritorio.destapada : interfaz.escritorio.tapada}`);

// Los cuadernos y la lapicera también cuentan cómo viene la charla.
const escritorio = (destapada: boolean, conMano: boolean) =>
  mesaCon("", cerrada("juli", conMano, destapada), lapicera(destapada), cerrada("bruno"));

const escritorioFinal = ({ libretas: { juli, bruno } }: Final) =>
  mesaCon(
    juli || bruno ? " con-notas" : "",
    juli ? abierta("juli", finales.notasDeJuli[juli]) : cerrada("juli"),
    lapicera(Boolean(juli || bruno)),
    bruno ? abierta("bruno", finales.notasDeBruno[bruno]) : cerrada("bruno"),
  );
