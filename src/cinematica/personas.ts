import { cabeza, gestoDeCara, mirando, type Animo, type Quien, type Tinte } from "./cabezas";
import {
  aplicar,
  caja,
  componer,
  cruz,
  escala,
  girar,
  largo,
  mezclar,
  mover,
  resta,
  suma,
  tramo,
  unitario,
  type Cara,
  type Color,
  type Matriz,
  type Punto,
} from "./formas";

// El azul es solo de la pintura: nada más en la escena se le parece.
export const AZUL: Color = [40, 96, 255];
export const MADERA: Color = [204, 146, 84];
export const CANO: Color = [92, 88, 78];

const GUARDAPOLVO: Color = [240, 233, 214];
const BOTON: Color = [128, 112, 92];
const PANTALON: Color = [104, 88, 72];
const ZAPATO: Color = [44, 38, 36];

const sombrear = (color: Color, k: number) => color.map((c) => c * k) as unknown as Color;

export interface Aspecto {
  // De quién es la cabeza. Con un tinte, sirve para otro chico.
  cabeza: Quien;
  tinte?: Tinte;
  // El cuello y las manos.
  piel: Color;
  // Los chicos están sentados. La seño, parada.
  parada?: boolean;
}

// Hacia dónde se apoya o se muestra una mano.
type Palma = "mesa" | "frente";

export interface Mano {
  donde: Punto;
  codo?: Punto;
  palma?: Palma;
  // De 0, limpia, a 1, toda azul.
  pintura?: number;
}

export interface Pose extends Animo {
  // En el piso, debajo del cuerpo.
  donde: Punto;
  // En radianes. Con 0 mira al pizarrón, y los positivos giran hacia su izquierda.
  gira?: number;
  inclina?: number;
  ladea?: number;
  hombros?: number;
  cabeza?: { gira?: number; baja?: number; ladea?: number };
  izquierda?: Mano;
  derecha?: Mano;
}

// Lo que no se dibuja cuando la cámara está en los ojos de esa persona.
type Parte = "cabeza";

export function persona(aspecto: Aspecto, pose: Pose, sin?: Parte): Cara[] {
  const { parada = false, piel } = aspecto;
  const { donde, gira = 0, inclina = 0, ladea = 0, hombros = 0 } = pose;
  const base = componer(mover(...donde), girar("y", gira));
  const cadera = parada ? 0.78 : 0.42;
  const alto = parada ? 0.52 : 0.32;
  const ancho = parada ? 0.4 : 0.31;
  const tronco = componer(base, mover(0, cadera, 0), girar("z", -ladea), girar("x", -inclina));
  const altoHombros = alto + hombros * 0.045;
  const caras: Cara[] = [
    // El guardapolvo, más ancho abajo.
    ...caja(componer(tronco, mover(0, alto / 2, 0)), [ancho * 1.08, alto, 0.21], GUARDAPOLVO, 0.86),
    // Los botones.
    ...[0.3, 0.55, 0.8].flatMap((k) => caja(componer(tronco, mover(0, alto * k, -0.108 + k * 0.012)), [0.018, 0.018, 0.01], BOTON)),
    // El cuello, un poco hacia atrás para que quede debajo del mentón.
    ...caja(componer(tronco, mover(0, altoHombros + 0.02, 0.045)), [0.085, 0.07, 0.08], sombrear(piel, 0.9)),
  ];
  if (parada) {
    caras.push(
      ...caja(componer(base, mover(0, 0.62, 0)), [0.52, 0.42, 0.34], GUARDAPOLVO, 0.78),
      ...[-0.1, 0.1].flatMap((x) => [
        ...caja(componer(base, mover(x, 0.24, 0)), [0.11, 0.42, 0.12], PANTALON),
        ...caja(componer(base, mover(x, 0.035, -0.04)), [0.11, 0.07, 0.24], ZAPATO),
      ]),
    );
  } else {
    caras.push(...silla(base), ...piernas(base));
  }

  for (const lado of [-1, 1] as const) {
    const hombro = aplicar(tronco, [lado * ancho * 0.5, altoHombros - 0.045, 0]);
    const reposo = aplicar(base, parada ? [lado * 0.27, 0.74, -0.04] : [lado * 0.13, 0.5, -0.2]);
    const mano = (lado < 0 ? pose.izquierda : pose.derecha) ?? { donde: reposo };
    caras.push(...brazo(hombro, mano, aplicar(girar("y", gira), [lado, -0.5, 0.45]), lado, parada, piel));
  }
  if (sin !== "cabeza") {
    const cuello = componer(tronco, mover(0, altoHombros + 0.045, 0.045));
    caras.push(...cabeza(aspecto.cabeza, gestoDeCara(pose), mirando(cuello, pose.cabeza ?? {}), parada ? 1 : 1.1, aspecto.tinte));
  }
  return caras;
}

function silla(base: Matriz): Cara[] {
  return [
    ...caja(componer(base, mover(0, 0.35, 0.02)), [0.34, 0.025, 0.34], MADERA),
    ...caja(componer(base, mover(0, 0.63, 0.19)), [0.34, 0.14, 0.02], MADERA),
    ...[-0.15, 0.15].flatMap((x) => [
      ...caja(componer(base, mover(x, 0.35, 0.18)), [0.02, 0.7, 0.02], CANO),
      ...caja(componer(base, mover(x, 0.17, -0.12)), [0.02, 0.34, 0.02], CANO),
    ]),
  ];
}

const piernas = (base: Matriz): Cara[] =>
  [-0.08, 0.08].flatMap((x) => [
    ...caja(componer(base, mover(x, 0.41, -0.13)), [0.11, 0.1, 0.28], GUARDAPOLVO),
    ...caja(componer(base, mover(x, 0.2, -0.25)), [0.08, 0.34, 0.08], PANTALON),
    ...caja(componer(base, mover(x, 0.03, -0.28)), [0.085, 0.06, 0.17], ZAPATO),
  ]);

function brazo(hombro: Punto, { donde, codo, palma = "mesa", pintura = 0 }: Mano, haciaAfuera: Punto, lado: number, adulto: boolean, piel: Color): Cara[] {
  const medio = codo ?? doblar(hombro, donde, adulto ? 0.29 : 0.19, haciaAfuera);
  const grosor = adulto ? 0.095 : 0.078;
  // El puño queda antes de la mano.
  const punio = mezclar(donde, medio, 0.05 / Math.max(0.05, largo(resta(medio, donde))));
  const color = piel.map((c, i) => c + (AZUL[i]! - c) * pintura) as unknown as Color;
  return [
    ...tramo(hombro, medio, grosor, grosor, GUARDAPOLVO),
    ...tramo(medio, punio, grosor * 0.92, grosor * 0.92, GUARDAPOLVO),
    ...mano(donde, unitario(resta(donde, medio)), palma, lado, color, adulto ? 1.25 : 1),
  ];
}

// Dónde queda el codo si el brazo tiene dos partes iguales.
function doblar(hombro: Punto, mano: Punto, parte: number, haciaAfuera: Punto): Punto {
  const eje = resta(mano, hombro);
  const mitad = largo(eje) / 2;
  const u = unitario(eje);
  const afuera = resta(haciaAfuera, escala(u, haciaAfuera[0] * u[0] + haciaAfuera[1] * u[1] + haciaAfuera[2] * u[2]));
  return suma(mezclar(hombro, mano, 0.5), escala(unitario(afuera), Math.sqrt(Math.max(0, parte ** 2 - mitad ** 2))));
}

// Una palma, cuatro dedos y un pulgar. Sobre la mesa van acostados. Si se muestra, la palma mira al frente.
function mano(donde: Punto, haciaDonde: Punto, palma: Palma, lado: number, color: Color, k: number): Cara[] {
  const abajo = palma === "mesa";
  const dedos: Punto = abajo ? unitario([haciaDonde[0], haciaDonde[1] * 0.25, haciaDonde[2]]) : unitario([haciaDonde[0] * 0.4, 1, -0.12]);
  const normal: Punto = abajo ? [0, 1, 0] : [0, 0, 1];
  const costado = unitario(cruz(dedos, normal));
  const en = (largoDedo: number, x: number): Punto => suma(donde, suma(escala(dedos, largoDedo * k), escala(costado, x * k)));
  return [
    ...tramo(en(-0.03, 0), en(0.03, 0), 0.062 * k, 0.024 * k, color, normal),
    ...[-0.0235, -0.008, 0.008, 0.0235].flatMap((x, i) =>
      tramo(en(0.03, x), en(i === 0 || i === 3 ? 0.062 : 0.072, x * 1.15), 0.0125 * k, 0.018 * k, color, normal),
    ),
    ...tramo(en(-0.012, -lado * 0.028), en(0.028, -lado * 0.05), 0.015 * k, 0.018 * k, color, normal),
  ];
}
