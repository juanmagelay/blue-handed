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
const TINTA: Color = [40, 28, 26];
const BOCA: Color = [104, 34, 30];
const ZAPATO: Color = [44, 38, 36];

const sombrear = (color: Color, k: number) => color.map((c) => c * k) as unknown as Color;

type Pelo = "corto" | "puntas" | "colita" | "maestra" | "comun";

export interface Aspecto {
  pelo: Pelo;
  tonoPelo: Color;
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

export interface Pose {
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
  // De -1, tristes, a 1, enojadas.
  cejas?: number;
  // De 0, cerrada, a 1.
  boca?: number;
  // De -1, para abajo, a 1.
  sonrisa?: number;
  // En segundos desde que empezó a llorar.
  llanto?: number;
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
    ...caja(componer(tronco, mover(0, altoHombros + 0.02, 0)), [0.1, 0.07, 0.1], sombrear(piel, 0.9)),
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
  if (sin !== "cabeza") caras.push(...cabeza(aspecto, pose, componer(tronco, mover(0, altoHombros + 0.045, 0))));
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

function cabeza({ pelo, tonoPelo, piel, parada = false }: Aspecto, pose: Pose, cuello: Matriz): Cara[] {
  const { cabeza: { gira = 0, baja = 0, ladea = 0 } = {}, cejas = 0, boca = 0, sonrisa = 0, llanto } = pose;
  const k = parada ? 0.95 : 1;
  const m = componer(cuello, girar("y", gira), girar("z", -ladea), girar("x", -baja), mover(0, 0.125 * k, 0));
  const en = (x: number, y: number, z: number, ...giros: Matriz[]) => componer(m, mover(x * k, y * k, z * k), ...giros);
  const c = (x: number, y: number, z: number, tam: Punto, color: Color, punta = 1) => caja(en(x, y, z), escala(tam, k), color, punta);
  const cara = -0.112;
  return [
    // La cara se afina hacia el mentón.
    ...caja(en(0, 0, 0, girar("x", Math.PI)), escala([0.235, 0.24, 0.215], k), piel, 0.84),
    ...c(0, -0.02, cara - 0.006, [0.026, 0.034, 0.03], sombrear(piel, 0.88)),
    ...[-1, 1].flatMap((lado) => [
      // Ojos con brillo, para que se note hacia dónde miran.
      ...c(lado * 0.056, 0.022, cara + 0.002, [0.046, 0.046, 0.012], [246, 240, 228]),
      ...c(lado * 0.054, 0.02, cara - 0.003, [0.028, 0.042, 0.012], TINTA),
      ...caja(en(lado * 0.056, 0.064 - Math.max(0, cejas) * 0.012, cara - 0.002, girar("z", lado * cejas * 0.42)), escala([0.062, 0.013, 0.014], k), TINTA),
      ...c(lado * 0.12, 0, 0.01, [0.02, 0.05, 0.04], sombrear(piel, 0.92)),
      // Las comisuras suben o bajan.
      ...c(lado * 0.028, -0.071 + sonrisa * 0.011, cara + 0.012, [0.02, 0.012, 0.014], BOCA),
      ...(llanto === undefined ? [] : lagrimas(lado, llanto).flatMap(([x, y, alto]) => c(x, y, cara - 0.004, [0.017, alto, 0.012], [236, 248, 252]))),
    ]),
    ...c(0, -0.071 - boca * 0.014, cara + 0.01, [0.05, 0.012 + boca * 0.05, 0.016], BOCA),
    ...peinado(pelo).flatMap(([x, y, z, tam, punta = 1, giro = 0]) =>
      caja(en(x, y, z, girar("z", giro)), escala(tam, k), tonoPelo, punta),
    ),
  ];
}

// Un surco debajo de cada ojo y una gota que cae.
function lagrimas(lado: number, tiempo: number): [x: number, y: number, alto: number][] {
  const cae = (tiempo * 1.3 + (lado > 0 ? 0.45 : 0)) % 1;
  return [
    [lado * 0.062, -0.022, Math.min(0.05, tiempo * 0.08)],
    [lado * 0.064, -0.045 - cae * 0.08, 0.022],
  ];
}

type Mechon = [x: number, y: number, z: number, tam: Punto, punta?: number, giro?: number];

function peinado(pelo: Pelo): Mechon[] {
  const gorro: Mechon[] = [
    [0, 0.12, 0.012, [0.276, 0.07, 0.276], 0.9],
    [0, 0.03, 0.105, [0.255, 0.18, 0.05]],
  ];
  switch (pelo) {
    // Melena hasta el mentón, con flequillo.
    case "corto":
      return [
        ...gorro,
        [0, 0.098, -0.112, [0.25, 0.034, 0.03]],
        ...[-1, 1].map((l): Mechon => [l * 0.128, 0.0, 0.03, [0.034, 0.22, 0.19]]),
        [0, -0.045, 0.115, [0.27, 0.13, 0.05]],
      ];
    case "puntas":
      return [
        ...gorro,
        ...[-0.1, -0.05, 0, 0.05, 0.1].flatMap((x): Mechon[] => [
          [x, 0.165, -0.06 + Math.abs(x) * 0.3, [0.06, 0.09, 0.06], 0.05, -x * 5],
          [x, 0.16, 0.06, [0.06, 0.08, 0.06], 0.05, -x * 5],
        ]),
      ];
    // Una cola de caballo al costado.
    case "colita":
      return [
        ...gorro,
        [0.03, 0.1, -0.112, [0.2, 0.03, 0.03]],
        [-0.15, 0.06, 0.07, [0.05, 0.05, 0.05]],
        [-0.185, -0.03, 0.07, [0.085, 0.19, 0.085], 0.7],
      ];
    case "maestra":
      return [
        ...gorro,
        [-0.05, 0.095, -0.112, [0.15, 0.04, 0.03]],
        ...[-1, 1].map((l): Mechon => [l * 0.128, -0.03, 0.02, [0.04, 0.27, 0.2]]),
        [0, -0.06, 0.12, [0.27, 0.2, 0.06]],
      ];
    case "comun":
      return [...gorro, [0, 0.1, -0.11, [0.24, 0.026, 0.026]]];
  }
}
