import datos from "./cabezas.json";
import { aplicar, componer, escala, girar, mover, type Cara, type Color, type Matriz, type Punto } from "./formas";

// Las cabezas de los personajes, con la misma forma y las mismas caras que en el resto del juego.
// En los datos hay una sola imagen con todas las caras, una por gesto, y el pelo de cada uno.

export type Quien = keyof typeof datos.cabezas;
export type Gesto =
  | "sereno"
  | "sonrie"
  | "habla"
  | "enojo"
  | "enojo_habla"
  | "enojo_grita"
  | "susto"
  | "triste"
  | "llora"
  | "llora_habla"
  | "llora_grita";

// Lo que cambia en una cara.
export interface Animo {
  // De -1, tristes, a 1, enojadas.
  cejas?: number;
  // De 0, cerrada, a 1.
  boca?: number;
  // De -1, para abajo, a 1.
  sonrisa?: number;
  // En segundos desde que empezó a llorar.
  llanto?: number;
}

export function gestoDeCara({ cejas = 0, boca = 0, sonrisa = 0, llanto }: Animo): Gesto {
  if (llanto !== undefined) return boca > 0.75 ? "llora_grita" : boca > 0.5 ? "llora_habla" : "llora";
  if (cejas >= 0.5) return boca > 0.7 ? "enojo_grita" : boca > 0.2 ? "enojo_habla" : "enojo";
  if (cejas <= -0.3) return boca > 0.2 ? "susto" : "triste";
  if (boca > 0.2) return "habla";
  return sonrisa > 0.3 ? "sonrie" : "sereno";
}

const bytes = (texto: string) => Uint8Array.from(atob(texto), (letra) => letra.charCodeAt(0));

export interface Imagen {
  ancho: number;
  alto: number;
  // Rojo, verde y azul de cada punto.
  puntos: Uint8Array;
}

function abrir(): Imagen {
  const colores = bytes(datos.colores);
  const indices = bytes(datos.puntos);
  const puntos = new Uint8Array(indices.length * 3);
  indices.forEach((indice, i) => puntos.set(colores.subarray(indice * 3, indice * 3 + 3), i * 3));
  return { ancho: datos.ancho, alto: datos.alto, puntos };
}
export const CARAS = abrir();
const ANCHO_DE_CARA = 64;

interface Forma {
  puntos: number[];
  uv: number[];
  // De a tres, los puntos de cada triángulo.
  cara: number[];
  oreja: number[];
  pelo: number[];
  gestos: string[];
}

export interface Tinte {
  piel: Color;
  pelo: Color;
}

// La cabeza apoyada en el cuello. Con un tinte, sirve para otro chico.
export function cabeza(quien: Quien, gesto: Gesto, cuello: Matriz, k = 1, tinte?: Tinte): Cara[] {
  const { puntos, uv, cara, oreja, pelo, gestos }: Forma = datos.cabezas[quien];
  const corre = Math.max(0, gestos.indexOf(gesto)) * ANCHO_DE_CARA;
  const lugares: Punto[] = [];
  const luces: Punto[] = [];
  for (let i = 0; i < puntos.length; i += 3) {
    const p: Punto = [puntos[i]!, puntos[i + 1]!, puntos[i + 2]!];
    lugares.push(aplicar(cuello, escala(p, k)));
    // La luz se calcula como en una pelota: si no, se notan las caras del modelo.
    luces.push(aplicar(cuello, escala([p[0], p[1] - 0.13, p[2]], 1)));
  }
  const centro = aplicar(cuello, [0, 0, 0]);
  const triangulos = (indices: readonly number[], corrido: number, color: Color): Cara[] =>
    Array.from({ length: indices.length / 3 }, (_, i) => {
      const tres = [indices[i * 3]!, indices[i * 3 + 1]!, indices[i * 3 + 2]!] as const;
      const hacia = ([0, 1, 2] as const).map((eje) => tres.reduce((total, v) => total + luces[v]![eje] - centro[eje], 0)) as unknown as Punto;
      return {
        puntos: tres.map((v) => lugares[v]!),
        color,
        hacia,
        imagen: tres.map((v) => [uv[v * 2]! + corrido, uv[v * 2 + 1]!] as const),
      };
    });
  const { piel, pelo: dePelo } = tinte ?? { piel: BLANCO, pelo: BLANCO };
  return [...triangulos(cara, corre, piel), ...triangulos(oreja, 0, piel), ...triangulos(pelo, 0, dePelo)];
}

const BLANCO: Color = [255, 255, 255];

// El mentón queda apenas por debajo de donde empieza el cuello, para que no se vea largo.
const HUNDIDA = -0.02;
// Dónde va la cabeza según hacia dónde mira.
export const mirando = (cuello: Matriz, { gira = 0, baja = 0, ladea = 0 }: { gira?: number; baja?: number; ladea?: number }) =>
  componer(cuello, girar("y", gira), girar("z", -ladea), girar("x", -baja), mover(0, HUNDIDA, 0));
