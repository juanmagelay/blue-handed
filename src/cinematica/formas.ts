// Las piezas con las que se arma la escena: cajas, cilindros y manchas. Todo son caras planas.
// Medidas en metros. "y" es la altura, y los chicos miran hacia "z" negativo, donde está el pizarrón.

export type Punto = readonly [x: number, y: number, z: number];
export type Color = readonly [rojo: number, verde: number, azul: number];

export interface Cara {
  puntos: readonly Punto[];
  color: Color;
  // Las de un cuerpo cerrado se ven solo de afuera. Un papel se ve de los dos lados.
  dosLados?: boolean;
  // Si lleva un dibujo: qué punto de la imagen va en cada esquina. El color entonces lo tiñe.
  imagen?: readonly (readonly [x: number, y: number])[];
  // Hacia dónde mira para la luz, si no es para donde mira la cara.
  hacia?: Punto;
}

// Tres filas de cuatro números: giro y posición.
export type Matriz = readonly number[];

export const mover = (x: number, y: number, z: number): Matriz => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];

export function girar(eje: "x" | "y" | "z", angulo: number): Matriz {
  const c = Math.cos(angulo);
  const s = Math.sin(angulo);
  if (eje === "x") return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0];
  if (eje === "y") return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0];
  return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0];
}

const multiplicar = (a: Matriz, b: Matriz): Matriz =>
  Array.from({ length: 12 }, (_, i) => {
    const fila = i - (i % 4);
    const columna = i % 4;
    const suma = a[fila]! * b[columna]! + a[fila + 1]! * b[columna + 4]! + a[fila + 2]! * b[columna + 8]!;
    return columna === 3 ? suma + a[fila + 3]! : suma;
  });

// La última se aplica primero.
export const componer = (...matrices: Matriz[]): Matriz => matrices.reduce(multiplicar);

export const aplicar = (m: Matriz, [x, y, z]: Punto): Punto => [
  m[0]! * x + m[1]! * y + m[2]! * z + m[3]!,
  m[4]! * x + m[5]! * y + m[6]! * z + m[7]!,
  m[8]! * x + m[9]! * y + m[10]! * z + m[11]!,
];

export const suma = (a: Punto, b: Punto): Punto => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const resta = (a: Punto, b: Punto): Punto => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const escala = (a: Punto, k: number): Punto => [a[0] * k, a[1] * k, a[2] * k];
export const largo = (a: Punto): number => Math.hypot(...a);
export const cruz = (a: Punto, b: Punto): Punto => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unitario = (a: Punto): Punto => escala(a, 1 / (largo(a) || 1));
export const mezclar = (a: Punto, b: Punto, k: number): Punto => suma(a, escala(resta(b, a), k));

// Las seis caras de una caja, con las puntas en orden para que la normal salga hacia afuera.
const LADOS = [
  [0, 1, 2, 3],
  [5, 4, 7, 6],
  [4, 0, 3, 7],
  [1, 5, 6, 2],
  [3, 2, 6, 7],
  [4, 5, 1, 0],
] as const;

// Una caja centrada en el origen. Con "punta" menor a 1, se afina hacia arriba.
export function caja(m: Matriz, [ancho, alto, fondo]: Punto, color: Color, punta = 1): Cara[] {
  const [x, y, z] = [ancho / 2, alto / 2, fondo / 2];
  const puntas = (
    [
      [-x, -y, z],
      [x, -y, z],
      [x * punta, y, z * punta],
      [-x * punta, y, z * punta],
      [-x, -y, -z],
      [x, -y, -z],
      [x * punta, y, -z * punta],
      [-x * punta, y, -z * punta],
    ] as const
  ).map((punto) => aplicar(m, punto));
  return LADOS.map((lado) => ({ puntos: lado.map((i) => puntas[i]!), color }));
}

// Una caja que va de un punto a otro: brazos, piernas y dedos. "arriba" es hacia dónde mira el espesor.
export function tramo(desde: Punto, hasta: Punto, ancho: number, espesor: number, color: Color, arriba: Punto = [0, 1, 0]): Cara[] {
  const eje = resta(hasta, desde);
  const alto = largo(eje);
  if (alto < 1e-4) return [];
  const u = unitario(eje);
  let lado = cruz(u, arriba);
  if (largo(lado) < 0.05) lado = cruz(u, [0, 0, 1]);
  const v = unitario(lado);
  const w = cruz(v, u);
  const c = mezclar(desde, hasta, 0.5);
  return caja([v[0], u[0], w[0], c[0], v[1], u[1], w[1], c[1], v[2], u[2], w[2], c[2]], [ancho, alto, espesor], color);
}

// Un cilindro parado sobre el origen.
export function cilindro(m: Matriz, abajo: number, arriba: number, alto: number, color: Color, lados = 10, tapa = color): Cara[] {
  const aro = (radio: number, y: number) =>
    Array.from({ length: lados }, (_, i) => {
      const a = (i / lados) * Math.PI * 2;
      return aplicar(m, [Math.cos(a) * radio, y, Math.sin(a) * radio]);
    });
  const base = aro(abajo, 0);
  const borde = aro(arriba, alto);
  const paredes = base.map((punto, i): Cara => {
    const j = (i + 1) % lados;
    return { puntos: [punto, borde[i]!, borde[j]!, base[j]!], color };
  });
  return [...paredes, { puntos: borde.toReversed(), color: tapa }, { puntos: base, color }];
}

// Un dibujo plano, apoyado en el plano de una matriz: "x" a la derecha y "z" hacia quien mira.
export const plano = (m: Matriz, puntos: readonly (readonly [x: number, z: number])[], color: Color, y = 0): Cara => ({
  puntos: puntos.map(([x, z]) => aplicar(m, [x, y, z])),
  color,
  dosLados: true,
});

export const rectangulo = (x0: number, z0: number, x1: number, z1: number) =>
  [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ] as const;

type Plano = readonly [x: number, z: number];

// Recorta un dibujo plano para que no se salga de un rectángulo.
export function recortar(puntos: readonly Plano[], x0: number, z0: number, x1: number, z1: number): Plano[] {
  const bordes: ((p: Plano) => number)[] = [(p) => p[0] - x0, (p) => x1 - p[0], (p) => p[1] - z0, (p) => z1 - p[1]];
  return bordes.reduce<Plano[]>((figura, adentro) => {
    return figura.flatMap((punto, i) => {
      const antes = figura.at(i - 1)!;
      const [a, b] = [adentro(antes), adentro(punto)];
      const cruce = (): Plano => {
        const k = a / (a - b);
        return [antes[0] + (punto[0] - antes[0]) * k, antes[1] + (punto[1] - antes[1]) * k];
      };
      if (b >= 0) return a >= 0 ? [punto] : [cruce(), punto];
      return a >= 0 ? [cruce()] : [];
    });
  }, [...puntos]);
}
