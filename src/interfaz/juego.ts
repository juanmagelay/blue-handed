import { empezar } from "../reglas/partida";
import type { Actitud } from "../reglas/tipos";
import { charla, interfaz } from "../textos";
import { pantallaDeCharla } from "./charla";
import { boton, crear, parrafos, titulo } from "./crear";
import { pantallaFinal } from "./final";

const sortear = (): Actitud => (Math.random() < 0.5 ? "duda" : "acusa");

// Lleva de una pantalla a la otra. Nada se guarda: al recargar, empieza de cero.
export function iniciar(raiz: HTMLElement, primera: Actitud = sortear()): void {
  let bruno = primera;

  const mostrar = (pantalla: HTMLElement, enfocar = true) => {
    raiz.replaceChildren(pantalla);
    window.scrollTo(0, 0);
    if (enfocar) pantalla.querySelector("h1")?.focus({ preventScroll: true });
  };

  const inicio = (enfocar = true) =>
    mostrar(
      crear(
        "div",
        { class: "pantalla inicio" },
        titulo(interfaz.inicio.titulo),
        ...parrafos(interfaz.inicio.bajada),
        crear("p", { class: "suave" }, interfaz.inicio.duracion),
        boton(interfaz.inicio.empezar, aula, "boton principal"),
      ),
      enfocar,
    );

  const escena = (textos: { titulo: string; seguir: string }, texto: string, seguir: () => void) =>
    mostrar(
      crear(
        "div",
        { class: "pantalla escena" },
        titulo(textos.titulo),
        ...parrafos([texto]),
        boton(textos.seguir, seguir, "boton principal"),
      ),
    );

  const aula = () => escena(interfaz.aula, charla.loQueViste, pasillo);
  const pasillo = () => escena(interfaz.pasillo, charla.pasillo[bruno], despacho);
  const despacho = () => mostrar(pantallaDeCharla(empezar(bruno), terminar));

  const otraActitud = () => {
    bruno = bruno === "duda" ? "acusa" : "duda";
  };
  const terminar = (partida: Parameters<typeof pantallaFinal>[0]) =>
    mostrar(
      pantallaFinal(partida, {
        // El aula ya se vio: se vuelve al pasillo, donde Bruno muestra su otra actitud.
        denuevo: () => {
          otraActitud();
          pasillo();
        },
        alInicio: () => {
          otraActitud();
          inicio();
        },
      }),
    );

  inicio(false);
}
