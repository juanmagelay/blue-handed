import { hayVoz } from "../red/voz";
import type { Actitud } from "../reglas/tipos";
import { charla, interfaz } from "../textos";
import { despertar, pausar } from "./audio";
import { crearAviso } from "./aviso";
import { crearBotonDeSonido } from "./boton-de-sonido";
import { crearCaja } from "./caja";
import { crearCapa } from "./capa";
import { charlar } from "./charla";
import { verCinematica } from "./cinematica";
import { crearEscena } from "./escena";
import { contarElFinal } from "./final";
import { crearFirma } from "./firma";
import { enElPasillo, narrar } from "./guion";
import { crearSelector } from "./idioma";
import { crearIndicadores } from "./indicadores";
import { sePuedeGrabar } from "./microfono";
import { prepararMuestras } from "./muestras";
import { traerVoces } from "./voces";
import { bajarLaVoz } from "./voz-de-norma";

const sortear = (): Actitud => (Math.random() < 0.5 ? "duda" : "acusa");

// El micrófono aparece solo si el navegador puede grabar y del otro lado hay quien escuche.
// Mientras se desarrolla aparece siempre, para revisar cómo entra en un celular aunque ahí no grabe.
export const sePuedeHablar = async (desarrollo = import.meta.env.DEV, contesta = hayVoz()) => (desarrollo || sePuedeGrabar()) && (await contesta);
// Lo que se espera esa respuesta antes de mostrar la primera pantalla, en milisegundos.
const ESPERA = 800;

// Lleva de un momento a otro. Nada se guarda: al recargar, empieza de cero.
export async function iniciar(raiz: HTMLElement, primera: Actitud = sortear()): Promise<never> {
  const escena = crearEscena();
  const caja = crearCaja(escena);
  const indicadores = crearIndicadores();
  raiz.replaceChildren(indicadores.elemento, crearBotonDeSonido(), escena.elemento, caja.elemento);
  prepararMuestras();
  // El primer toque o la primera tecla, en cualquier parte. Va antes que cualquier botón, para que ese mismo ya suene.
  for (const gesto of ["pointerdown", "pointerup", "keydown", "click"]) window.addEventListener(gesto, despertar, { capture: true });
  document.addEventListener("visibilitychange", () => pausar(document.hidden));

  let hablar = false;
  const contesta = hayVoz();
  const averiguado = sePuedeHablar(undefined, contesta).then((si) => {
    hablar = si;
    // Los avisos de la voz ocupan un renglón más.
    caja.elemento.classList.toggle("con-voz", si);
  });

  let bruno = primera;
  let desdeElInicio = true;
  let yaJugo = false;
  const jugarUna = async () => {
    indicadores.esconder();
    if (desdeElInicio) {
      const { titulo, bajada, empezar } = interfaz.inicio;
      const selector = crearSelector();
      escena.ir("inicio", titulo, { visible: true, contenido: [selector.elemento] });
      selector.retomar();
      // El botón que trajo hasta acá ya no está: el lector de pantalla sigue desde el título.
      if (yaJugo) escena.elemento.querySelector("h1")?.focus({ preventScroll: true });
      yaJugo = true;
      await Promise.race([averiguado, new Promise((listo) => setTimeout(listo, ESPERA))]);
      await caja.ofrecer({ linea: bajada, aviso: crearAviso(hablar), boton: empezar, debajo: crearFirma() });
      // Con el llanto termina la cinemática. Lo demás se baja mientras se la mira, y al final lo que más pesa.
      // Eso es la voz para lo que Norma inventa: si no hay quien conteste, no hace falta.
      void traerVoces("llanto", "pasillo", "despacho").then(async () => (await contesta) && bajarLaVoz());
      caja.vaciar();
      if (!(await verCinematica(escena))) {
        escena.ir("aula", charla.paraJugar.titulo, { visible: true });
        await caja.leer(narrar(charla.paraJugar.textos));
      }
    }
    // Al volver a jugar, el aula ya se vio: arranca en el pasillo, con la otra actitud de Bruno.
    escena.ir("pasillo", interfaz.lugares.pasillo, {
      contenido: [crearCapa(`pasillo-${bruno}`, 0.5)],
    });
    await caja.leer(enElPasillo(bruno));
    desdeElInicio = await contarElFinal(
      caja,
      escena,
      indicadores,
      await charlar(caja, escena, indicadores, bruno, () => hablar),
    );
    bruno = bruno === "duda" ? "acusa" : "duda";
  };
  let seguidas = 0;
  for (;;) {
    const empezo = Date.now();
    try {
      await jugarUna();
      seguidas = 0;
    } catch (error) {
      // Mejor volver a la primera pantalla que quedar trabado en la mitad. Si falla apenas empieza, no insiste.
      console.error(error);
      seguidas = Date.now() - empezo < 1000 ? seguidas + 1 : 1;
      if (seguidas > 2) throw error;
      desdeElInicio = true;
    }
  }
}
