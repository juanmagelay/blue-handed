import { nivelar, type Pista } from "./sintesis";
import { temaDeGanaste, temaDeInicio, temaDePerdiste } from "./tema";
import { timbre } from "./timbre";

// Arma la música y el timbre en segundo plano, para que la página no se trabe.

export interface Armada {
  nombre: "inicio" | "ganaste" | "perdiste" | "timbre";
  izquierda: Float32Array<ArrayBuffer>;
  derecha: Float32Array<ArrayBuffer>;
}

// En el orden en que hacen falta.
const RECETAS: readonly [Armada["nombre"], () => Pista][] = [
  ["inicio", temaDeInicio],
  ["timbre", timbre],
  ["ganaste", temaDeGanaste],
  ["perdiste", temaDePerdiste],
];

// Todas salen igual de fuertes. Cuánto se oye cada una se decide después.
for (const [nombre, armar] of RECETAS) {
  const pista = armar();
  nivelar(pista, -20);
  const { izquierda, derecha } = pista;
  postMessage({ nombre, izquierda, derecha } as Armada, { transfer: [izquierda.buffer, derecha.buffer] });
}
postMessage(null);
