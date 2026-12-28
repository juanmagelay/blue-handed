import { INICIO, MAXIMO, MINIMO } from "../reglas/puntos";
import type { Partida } from "../reglas/tipos";
import { finales, interfaz } from "../textos";
import { boton, crear, parrafos, titulo } from "./crear";
import { escritorio } from "./escritorio";
import { numero } from "./guion";

// Muestra de dónde salió y a dónde llegó cada métrica, no el número suelto.
function recorrido(nombre: string, desde: number, hasta: number): HTMLElement {
  const lugar = (valor: number) => `${((valor - MINIMO) / (MAXIMO - MINIMO)) * 100}%`;
  const barra = crear("span", { class: "barra", "aria-hidden": "true" }, crear("i", { class: "tramo" }), crear("i", { class: "punta" }));
  barra.style.setProperty("--menor", lugar(Math.min(desde, hasta)));
  barra.style.setProperty("--mayor", lugar(Math.max(desde, hasta)));
  barra.style.setProperty("--hasta", lugar(hasta));
  return crear(
    "div",
    { class: "metrica" },
    crear("dt", {}, nombre),
    crear("dd", {}, interfaz.final.recorrido(numero(desde), numero(hasta)), barra),
  );
}

export function pantallaFinal(partida: Partida, acciones: { denuevo: () => void; alInicio: () => void }): HTMLElement {
  const final = partida.final!;
  const { titulo: nombre, parrafos: texto } = finales.contarFinal(final);
  const pantalla = crear("div", { class: "pantalla final" }, titulo(nombre), ...parrafos(texto));

  // Un daño real no es un resultado del juego: sin libretas, sin puntos y sin invitar a repetir.
  if (final.id === "riesgo") {
    pantalla.append(boton(interfaz.final.alInicio, acciones.alInicio));
    return pantalla;
  }

  pantalla.append(
    escritorio(partida),
    crear(
      "dl",
      { class: "metricas" },
      recorrido(interfaz.final.confianza, INICIO.confianza, partida.confianza),
      recorrido(interfaz.final.amistad, INICIO.amistad[partida.bruno], partida.amistad),
    ),
    crear("p", { class: "suave" }, interfaz.final.otraVez[partida.bruno]),
    boton(interfaz.final.denuevo, acciones.denuevo, "boton principal"),
  );
  return pantalla;
}
