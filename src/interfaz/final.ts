import type { Partida } from "../reglas/tipos";
import { finales, interfaz } from "../textos";
import type { Caja } from "./caja";
import { crear } from "./crear";
import type { Escena } from "./escena";
import { narrarElFinal } from "./guion";
import type { Indicadores } from "./indicadores";

// Cuenta el final. Devuelve true si hay que volver a la primera pantalla.
export async function contarElFinal(
  caja: Caja,
  escena: Escena,
  indicadores: Indicadores,
  partida: Partida,
): Promise<boolean> {
  const final = partida.final!;
  const { titulo, parrafos } = finales.contarFinal(final);
  const textos = interfaz.final;
  // El título recibe el foco para que el lector de pantalla lo diga.
  const enfocarTitulo = () => escena.elemento.querySelector("h1")?.focus();

  // Un daño real no es un resultado del juego: sin escritorio, sin puntos y todo a la vista.
  if (final.id === "riesgo") {
    indicadores.esconder();
    const texto = crear("div", { class: "papel" }, ...parrafos.map(({ texto: parrafo }) => crear("p", {}, parrafo)));
    escena.ir("detenido", titulo, { visible: true, contenido: [texto] });
    const listo = caja.ofrecer({ boton: textos.alInicio });
    enfocarTitulo();
    await listo;
    return true;
  }

  escena.reaccionar(null);
  indicadores.mover(null);
  await caja.leer(narrarElFinal(parrafos));
  escena.terminar(titulo, final);
  indicadores.terminar(partida);
  // La cinemática y el idioma están en la primera pantalla: sin esto, para volver a verlos había que recargar.
  const listo = caja.ofrecer({ boton: textos.denuevo, otro: textos.menu });
  enfocarTitulo();
  return (await listo) === "otro";
}
