import { aula, clase, GOLPE, GRITO, LUGAR_DE_SOFI, TURNOS, type Mirada } from "./accidente";
import type { Camara } from "./dibujo";
import type { Cara } from "./formas";
import type { Ruido, Suena } from "./ruidos";

// Desde dónde se mira en cada momento. La cámara no se mueve: solo cambia de lugar.

export type IdPlano = "mesa" | "discuten" | "se_arreglan" | "apoya" | "derrame" | "frena" | "grito" | "azules";

export interface Plano extends Mirada {
  id: IdPlano;
  // En segundos.
  hasta: number;
  camara: Camara;
  // Con la preferencia de menos movimiento se ven estos momentos, quietos.
  quietos: readonly number[];
}

const OJOS_DE_JULI = [-0.29, 0.96, 0.02] as const;

export const PLANOS: readonly Plano[] = [
  { id: "mesa", hasta: 4.5, camara: { ojo: [0, 1.75, -0.3], mira: [0, 0.6, -0.36], lente: 44 }, quietos: [1.6, 2.7] },
  { id: "discuten", hasta: 10.4, camara: { ojo: [0, 1.22, -2.0], mira: [0, 0.86, 0.3], lente: 40 }, quietos: [5.6, 8.2] },
  { id: "se_arreglan", hasta: 15.8, camara: { ojo: [0, 1.12, -1.6], mira: [0, 0.8, 0.2], lente: 40 }, quietos: [12.2, 15] },
  // Solo la hoja de Juli y sus dos manos. El frasco queda afuera del cuadro.
  { id: "apoya", desde: "juli", hasta: GOLPE + 0.9, camara: { ojo: OJOS_DE_JULI, mira: [-0.335, 0.6, -0.42], lente: 36 }, quietos: [17.5] },
  { id: "derrame", desde: "juli", hasta: 21.3, camara: { ojo: OJOS_DE_JULI, mira: [0.02, 0.6, -0.4], lente: 56 }, quietos: [19.6] },
  { id: "frena", hasta: 26.6, camara: { ojo: [0.02, 1.22, -1.42], mira: [0.02, 0.73, -0.2], lente: 34 }, quietos: [22.6, 25.6] },
  { id: "grito", hasta: 29.3, camara: { ojo: [0, 1.5, 0.98], mira: [0, 0.98, -1.2], lente: 46 }, quietos: [28.8] },
  { id: "azules", hasta: 33, camara: { ojo: [0, 1.15, -1.55], mira: [0, 0.78, 0], lente: 40 }, quietos: [31] },
];

export const DURACION = PLANOS.at(-1)!.hasta;

// La misma escena vista por Sofi. Es la única cámara que muestra el codo de Bruno.
// El frasco queda en la mitad de arriba, porque abajo va lo que se lee.
export const DESDE_SOFI = {
  desde: "sofi",
  camara: { ojo: [LUGAR_DE_SOFI[0], 1.02, LUGAR_DE_SOFI[2] - 0.1], mira: [0.02, 0.5, -0.3], lente: 30 },
  // En una pantalla más alta que ancha, más cerca y un poco desde arriba: si no, el codo se ve muy chico.
  parada: { ojo: [LUGAR_DE_SOFI[0], 1.2, 1.1], mira: [0.03, 0.5, -0.3], lente: 21 },
} as const satisfies Mirada & { camara: Camara; parada: Camara };

// La seño les habla a todos. Se la mira desde atrás de Juli y de Bruno.
export const EN_CLASE: { camara: Camara; parada: Camara } = {
  camara: { ojo: [0, 1.55, 1], mira: [0, 1.06, -2.5], lente: 34 },
  parada: { ojo: [0, 1.55, 1], mira: [0, 0.98, -2.5], lente: 27 },
};
export const carasEnClase = clase;

// Qué parte se repite al final, y el momento quieto para quien prefiere menos movimiento.
export const REPETICION = { desde: 14, hasta: 20, quieto: GOLPE - 0.2 } as const;

export const planoEn = (t: number): Plano => PLANOS.find(({ hasta }) => t < hasta) ?? PLANOS.at(-1)!;

// El último momento quieto que ya llegó.
export function momentoQuieto(t: number): number {
  const plano = planoEn(t);
  return plano.quietos.findLast((momento) => momento <= t) ?? plano.quietos[0]!;
}

export const carasEn = (t: number, vista: Mirada): Cara[] => aula(t, vista);

// El golpe del frasco también se ve: sacude la imagen.
export function camaraEn(t: number, { camara }: Plano): Camara {
  const pasaron = t - GOLPE;
  if (pasaron < 0 || pasaron > 0.4) return camara;
  const [x, y, z] = camara.mira;
  return { ...camara, mira: [x, y + Math.sin(pasaron * 50) * 0.018 * (1 - pasaron / 0.4), z] };
}

const cada = (ruido: Ruido, ...momentos: number[]): Suena[] => momentos.map((cuando) => ({ cuando, ruido }));

// Lo que se oye. En la discusión los dos hablan igual de fuerte y la misma cantidad de tiempo.
export const RUIDOS: readonly Suena[] = [
  ...(["juli", "bruno"] as const).flatMap((quien) =>
    TURNOS[quien].flatMap(([desde, hasta]) =>
      cada(`voz_${quien}`, ...Array.from({ length: Math.round((hasta - desde) / 0.2) }, (_, i) => desde + i * 0.2)),
    ),
  ),
  // Juli prueba su hoja en tres lugares, Bruno corre la suya, ella apoya la de ella y al final levanta la de él.
  ...cada("papel", 0.9, 1.9, 3, 14.1, 16.5, 24.4),
  ...cada("golpe", GOLPE),
  ...cada("chorro", GOLPE + 0.2),
  // Las manos de los dos contra la mesa.
  ...cada("palma", 21.8, 22.7),
  ...cada("grito", GRITO),
  ...cada("llora", 28.4, 29.8, 30.9, 32),
].toSorted((a, b) => a.cuando - b.cuando);
