import type { Actitud, Hecho, Lectura, Partida } from "./tipos";

export const MINIMO = -100;
export const MAXIMO = 100;

export const INICIO: { confianza: number; amistad: Record<Actitud, number> } = {
  confianza: -20,
  amistad: { duda: -20, acusa: -60 },
};

// Cuánto cambian la confianza de Norma y la amistad con Bruno.
export const PUNTOS: Record<Hecho, readonly [norma: number, bruno: number]> = {
  ocupada: [30, 10],
  manos: [20, 10],
  huellas: [30, 20],
  pelea: [20, 30],
  lo_culpa: [30, -60],
  lo_cuida: [10, 30],
  miente: [0, -30],
  se_culpa: [-20, 0],
  niega: [-40, -20],
  // Es el costo de la primera evasiva. Las que siguen cuestan cada vez más.
  nada: [-10, 0],
  repite: [0, 0],
  insiste: [0, 0],
  contesta: [0, 0],
};

// Lo que Norma recuerda: repetirlo no suma ni resta.
const SE_RECUERDA: readonly Hecho[] = ["ocupada", "manos", "huellas", "pelea", "lo_culpa", "lo_cuida", "miente"];

export const limitar = (valor: number) => Math.max(MINIMO, Math.min(MAXIMO, valor));

export function hechosDe(partida: Partida, lectura: Lectura): Hecho[] {
  const dichos: Hecho[] = [...new Set(lectura.pistas)];
  if (lectura.sobreBruno !== "nada") dichos.push(lectura.sobreBruno);

  // Cada cosa cuenta una sola vez, menos las mentiras, que restan siempre.
  const hechos = dichos.filter((hecho) => !partida.vistas.includes(hecho));
  if (lectura.seCulpa) hechos.push("se_culpa");
  if (lectura.niegaDiscusion) hechos.push("niega");
  if (hechos.length) return hechos;

  if (dichos.includes("lo_culpa")) return ["insiste"];
  if (dichos.length) return ["repite"];
  // En la última pregunta, evadir ya no resta.
  return lectura.evade && partida.fase === "charla" ? ["nada"] : ["contesta"];
}

// Suma los puntos en la partida y devuelve qué se movió.
export function puntuar(partida: Partida, lectura: Lectura) {
  const hechos = hechosDe(partida, lectura);
  const evadio = hechos[0] === "nada";
  partida.vacios = evadio ? partida.vacios + 1 : 0;

  let norma = 0;
  let bruno = 0;
  for (const hecho of hechos) {
    norma += PUNTOS[hecho][0];
    bruno += PUNTOS[hecho][1];
    if (SE_RECUERDA.includes(hecho)) partida.vistas.push(hecho);
  }
  if (evadio) norma *= partida.vacios;

  partida.confianza = limitar(partida.confianza + norma);
  partida.amistad = limitar(partida.amistad + bruno);
  return { hechos, norma, bruno };
}
