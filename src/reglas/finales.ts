import type { Actitud, Final, IdFinal, Partida } from "./tipos";

// Qué hizo Juli: se defendió sin culpar a nadie, culpó a Bruno o se echó la culpa.
export type Fila = "defiende" | "culpa" | "sacrificio";

const MATRIZ: Record<Fila, Record<Actitud, IdFinal>> = {
  defiende: { duda: "A1", acusa: "A2" },
  culpa: { duda: "B1", acusa: "B2" },
  sacrificio: { duda: "C", acusa: "C" },
};

// Al llegar a uno de los cinco finales, las métricas pasan a estos valores.
const METRICAS: Partial<Record<IdFinal, readonly [confianza: number, amistad: number]>> = {
  A1: [100, 100],
  A2: [100, 0],
  B1: [-100, -100],
  B2: [-100, -100],
  C: [-100, 100],
};

export function finalDe(partida: Partida, fila: Fila): Final {
  const id = MATRIZ[fila][partida.bruno];
  const testigo = fila === "culpa" && partida.testigo;
  const juli =
    fila === "culpa" ? (testigo ? "invento_acusacion" : "acuso_sin_ver") : fila === "sacrificio" ? "se_culpo" : null;
  return {
    id,
    bruno: partida.bruno,
    testigo,
    libretas: { juli, bruno: id === "B2" ? "acuso_sin_ver" : null },
  };
}

export function terminar(partida: Partida, final: Final): void {
  const metricas = METRICAS[final.id];
  if (metricas) [partida.confianza, partida.amistad] = metricas;
  partida.fase = "fin";
  partida.confirmando = false;
  partida.final = final;
}
