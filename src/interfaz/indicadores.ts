import { INICIO, MAXIMO, MINIMO } from "../reglas/puntos";
import type { Actitud, Partida } from "../reglas/tipos";
import { interfaz } from "../textos";
import { crear } from "./crear";
import { numero, tonoDelCambio, tonoDelValor, type Medidas } from "./guion";

export interface Indicadores {
  elemento: HTMLElement;
  // Arranca una charla nueva.
  empezar(bruno: Actitud): void;
  // Muestra cuánto se movió cada uno. Sin cambios, solo borra el último movimiento.
  mover(medidas: Medidas | null): void;
  // Al final, muestra de dónde salió y a dónde llegó cada uno.
  terminar(partida: Partida): void;
  esconder(): void;
}

// La confianza de Norma y la amistad con Bruno, siempre a la vista durante la partida.
export function crearIndicadores(): Indicadores {
  const textos = interfaz.indicadores;
  const confianza = crearIndicador(textos.confianza);
  const amistad = crearIndicador(textos.amistad);
  const elemento = crear(
    "dl",
    { class: "indicadores", "aria-label": textos.titulo },
    confianza.elemento,
    amistad.elemento,
  );
  elemento.hidden = true;

  return {
    elemento,

    empezar(bruno) {
      elemento.hidden = false;
      confianza.mostrar(INICIO.confianza, numero(INICIO.confianza));
      amistad.mostrar(INICIO.amistad[bruno], numero(INICIO.amistad[bruno]));
    },

    mover(medidas) {
      confianza.borrarCambio();
      amistad.borrarCambio();
      if (!medidas) return;
      confianza.mostrar(medidas.confianza.valor, numero(medidas.confianza.valor), medidas.confianza.cambio);
      amistad.mostrar(medidas.amistad.valor, numero(medidas.amistad.valor), medidas.amistad.cambio);
    },

    terminar(partida) {
      const recorrido = (desde: number, hasta: number) => textos.recorrido(numero(desde), numero(hasta));
      confianza.mostrar(partida.confianza, recorrido(INICIO.confianza, partida.confianza));
      amistad.mostrar(partida.amistad, recorrido(INICIO.amistad[partida.bruno], partida.amistad));
    },

    esconder() {
      elemento.hidden = true;
    },
  };
}

function crearIndicador(nombre: string) {
  const valor = crear("span", { class: "valor" });
  const cambio = crear("span", { class: "cambio" });
  const relleno = crear("span", { class: "relleno" });
  const elemento = crear(
    "div",
    { class: "indicador" },
    crear("dt", {}, nombre),
    crear("dd", {}, cambio, valor, crear("span", { class: "barra", "aria-hidden": "true" }, relleno)),
  );
  const lugar = (numero: number) => ((numero - MINIMO) / (MAXIMO - MINIMO)) * 100;

  return {
    elemento,
    borrarCambio: () => cambio.replaceChildren(),
    // El color acompaña, pero el número y el signo siempre están.
    mostrar(hasta: number, texto: string, movimiento?: number) {
      valor.textContent = texto;
      relleno.setAttribute("data-tono", tonoDelValor(hasta));
      // En cero también se ve un poco, en gris.
      const ancho = hasta ? 0 : 2;
      relleno.style.setProperty("left", `${lugar(Math.min(0, hasta)) - ancho}%`);
      relleno.style.setProperty("right", `${100 - lugar(Math.max(0, hasta)) - ancho}%`);
      cambio.replaceChildren();
      if (movimiento === undefined) return;
      const marca = crear("span", { "data-tono": tonoDelCambio(movimiento) }, movimiento ? numero(movimiento) : "=");
      cambio.append(marca);
    },
  };
}
