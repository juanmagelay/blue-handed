import type { Partida } from "../reglas/tipos";
import { finales, interfaz } from "../textos";
import { crear } from "./crear";

const textos = interfaz.escritorio;

function libreta(dueno: "juli" | "bruno", estado: string, nota: string | null): HTMLElement {
  const tuya = dueno === "juli";
  return crear(
    "li",
    { class: `libreta libreta-${dueno}` },
    crear("span", { class: "que" }, tuya ? textos.tuLibreta : textos.libretaDeBruno),
    nota
      ? null
      : crear(
          "span",
          { class: `tapa${estado === textos.conMano ? " tapa-con-mano" : ""}`, "aria-hidden": "true" },
          crear("span", { class: "etiqueta" }, interfaz.personajes[dueno]),
        ),
    crear("span", { class: "como" }, estado),
    nota ? crear("p", { class: "nota" }, nota) : null,
  );
}

// Las libretas y la lapicera cuentan cómo viene la charla sin mostrar números.
export function escritorio(partida: Partida): HTMLElement {
  const notaJuli = partida.final?.libretas.juli ?? null;
  const notaBruno = partida.final?.libretas.bruno ?? null;
  const conMano = !partida.final && partida.oportunidad === "abierta";
  return crear(
    "section",
    { class: "escritorio", "aria-label": textos.titulo },
    crear(
      "ul",
      { class: "escritorio-cosas", role: "list" },
      libreta(
        "juli",
        notaJuli ? textos.abierta : conMano ? textos.conMano : textos.cerrada,
        notaJuli && finales.notasDeJuli[notaJuli],
      ),
      libreta("bruno", notaBruno ? textos.abierta : textos.cerrada, notaBruno && finales.notasDeBruno[notaBruno]),
      partida.final
        ? null
        : crear(
            "li",
            { class: `lapicera${partida.lapiceraDestapada ? " lapicera-destapada" : ""}` },
            crear("span", { class: "que" }, textos.lapicera),
            crear("span", { class: "lapicera-dibujo", "aria-hidden": "true" }),
            crear("span", { class: "como" }, partida.lapiceraDestapada ? textos.destapada : textos.tapada),
          ),
    ),
  );
}
