import type { Actitud } from "../reglas/tipos";
import { charla, interfaz } from "../textos";
import { despertar, pausar } from "./audio";
import { crearBotonDeSonido } from "./boton-de-sonido";
import { crearCaja } from "./caja";
import { charlar } from "./charla";
import { verCinematica } from "./cinematica";
import { crear } from "./crear";
import { crearEscena } from "./escena";
import { contarElFinal } from "./final";
import { enElPasillo, narrar } from "./guion";
import { crearIndicadores } from "./indicadores";
import { prepararMuestras } from "./muestras";
import { traerVoces } from "./voces";
import { bajarLaVoz } from "./voz-de-norma";

const sortear = (): Actitud => (Math.random() < 0.5 ? "duda" : "acusa");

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

  let bruno = primera;
  let desdeElInicio = true;
  for (;;) {
    if (desdeElInicio) {
      const { titulo, bajada, aviso, empezar } = interfaz.inicio;
      escena.ir("inicio", titulo, { visible: true, contenido: [crear("div", { class: "huellas" })] });
      await caja.ofrecer({ linea: bajada, aviso, boton: empezar });
      // Con el llanto termina la cinemática. Lo demás se baja mientras se la mira, y al final lo que más pesa.
      void traerVoces("llanto", "pasillo", "despacho").then(bajarLaVoz);
      caja.vaciar();
      if (!(await verCinematica(escena))) {
        escena.ir("aula", charla.paraJugar.titulo, { visible: true });
        await caja.leer(narrar(charla.paraJugar.textos));
      }
    }
    // Al volver a jugar, el aula ya se vio: arranca en el pasillo, con la otra actitud de Bruno.
    indicadores.esconder();
    escena.ir("pasillo", interfaz.lugares.pasillo, {
      contenido: [crear("span", { class: "capa llega", "data-tira": `pasillo-${bruno}`, "aria-hidden": "true" })],
    });
    await caja.leer(enElPasillo(bruno));
    desdeElInicio = await contarElFinal(
      caja,
      escena,
      indicadores,
      await charlar(caja, escena, indicadores, bruno),
    );
    bruno = bruno === "duda" ? "acusa" : "duda";
  }
}
