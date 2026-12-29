import type { Actitud } from "../reglas/tipos";
import { charla, interfaz } from "../textos";
import { crearCaja } from "./caja";
import { charlar } from "./charla";
import { verCinematica } from "./cinematica";
import { crear } from "./crear";
import { crearEscena } from "./escena";
import { contarElFinal } from "./final";
import { narrar } from "./guion";
import { crearIndicadores } from "./indicadores";

const sortear = (): Actitud => (Math.random() < 0.5 ? "duda" : "acusa");

// Lleva de un momento a otro. Nada se guarda: al recargar, empieza de cero.
export async function iniciar(raiz: HTMLElement, primera: Actitud = sortear()): Promise<never> {
  const escena = crearEscena();
  const caja = crearCaja(escena);
  const indicadores = crearIndicadores();
  raiz.replaceChildren(indicadores.elemento, escena.elemento, caja.elemento);

  let bruno = primera;
  let desdeElInicio = true;
  for (;;) {
    if (desdeElInicio) {
      const { titulo, bajada, aviso, empezar } = interfaz.inicio;
      escena.ir("inicio", titulo, { visible: true, contenido: [crear("div", { class: "huellas" })] });
      await caja.ofrecer({ linea: bajada, aviso, boton: empezar });
      caja.vaciar();
      if (!(await verCinematica(escena))) {
        // Quien la saltea igual tiene que saber qué pasó.
        escena.ir("aula", interfaz.lugares.aula);
        await caja.leer(narrar([charla.loQueViste]));
      }
    }
    // Al volver a jugar, el aula ya se vio: arranca en el pasillo, con la otra actitud de Bruno.
    indicadores.esconder();
    escena.ir("pasillo", interfaz.lugares.pasillo, {
      contenido: [crear("span", { class: "capa llega", "data-tira": `pasillo-${bruno}`, "aria-hidden": "true" })],
    });
    await caja.leer(narrar([charla.pasillo[bruno]]));
    desdeElInicio = await contarElFinal(
      caja,
      escena,
      indicadores,
      await charlar(caja, escena, indicadores, bruno),
    );
    bruno = bruno === "duda" ? "acusa" : "duda";
  }
}
