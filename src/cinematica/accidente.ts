import {
  aplicar,
  caja,
  cilindro,
  componer,
  girar,
  mezclar,
  mover,
  plano,
  recortar,
  rectangulo,
  resta,
  suma,
  type Cara,
  type Color,
  type Matriz,
  type Punto,
} from "./formas";
import { AZUL, CANO, MADERA, persona, type Aspecto, type Pose } from "./personas";

// Lo que pasó en el aula, segundo a segundo. No sabe nada de cámaras: se puede mirar desde cualquier lado,
// también desde el lugar de Sofi. Son cajas y cilindros con los colores de la escuela. El azul es solo de la pintura.

const PAPEL: Color = [250, 246, 234];
const PAPEL_DE_ATRAS: Color = [196, 186, 164];
const LAPIZ: Color = [122, 112, 100];
const PARED: Color = [222, 208, 176];
const PARED_DE_COSTADO: Color = [208, 194, 162];
const ZOCALO: Color = [86, 118, 92];
const MARCO: Color = [150, 100, 54];
const CIELO: Color = [236, 240, 236];
const TIZA: Color = [214, 220, 204];

// ---------- Tiempo

const limitar = (x: number) => Math.min(1, Math.max(0, x));
// De 0 a 1 entre dos momentos, arrancando y frenando suave.
const entre = (t: number, desde: number, hasta: number) => {
  const k = limitar((t - desde) / (hasta - desde));
  return k * k * (3 - 2 * k);
};

// Pasa por cada valor en su momento.
function numero(t: number, ...claves: [cuando: number, valor: number][]): number {
  return claves.reduce((valor, [cuando, siguiente], i) => {
    const antes = claves[i - 1];
    return antes ? valor + (siguiente - antes[1]) * entre(t, antes[0], cuando) : siguiente;
  }, 0);
}
function lugar(t: number, ...claves: [cuando: number, valor: Punto][]): Punto {
  const eje = (i: 0 | 1 | 2) => numero(t, ...claves.map(([cuando, valor]): [number, number] => [cuando, valor[i]]));
  return [eje(0), eje(1), eje(2)];
}
const vaiven = (t: number, porSegundo: number) => Math.sin(t * Math.PI * 2 * porSegundo);

// El codo de Bruno toca el frasco. Solo se ve desde el lugar de Sofi.
export const GOLPE = 18;
// Bruno grita, y la seño se da vuelta.
export const GRITO = 26.9;

// ---------- La mesa

const MESA = { ancho: 0.86, fondo: 0.5, alto: 0.6, z: -0.42 };
const HOJA = { ancho: 0.36, alto: 0.26 };
const FRASCO = { x: 0.02, z: -0.235 };
const JULI: Punto = [-0.29, 0, 0.06];
const BRUNO: Punto = [0.29, 0, 0.06];

// Las hojas: dónde está el centro, cuánto giran y cuánto se levantan.
function hojaDeJuli(t: number): Matriz {
  const [x, y, z] = lugar(
    t,
    // Prueba en un lugar, no entra, prueba en otro.
    [0.4, [-0.46, 0.72, -0.4]],
    [1.3, [-0.13, 0.612, -0.41]],
    [1.8, [-0.13, 0.612, -0.41]],
    [2.4, [-0.33, 0.612, -0.4]],
    [2.9, [-0.33, 0.612, -0.4]],
    [3.5, [-0.12, 0.612, -0.41]],
    // Espera en la falda mientras Bruno hace lugar.
    [10.6, [-0.12, 0.612, -0.41]],
    [11.6, [-0.3, 0.66, -0.26]],
    [15.9, [-0.3, 0.68, -0.27]],
    // La apoya en el lugar que quedó libre.
    [17.1, [-0.225, 0.604, -0.41]],
  );
  const giro = numero(t, [0.4, 0.35], [1.3, 0.1], [1.8, 0.1], [2.4, -0.06], [2.9, -0.06], [3.5, 0.08], [15.9, 0.08], [17.1, 0]);
  const levanta = numero(t, [10.6, 0], [11.6, 0.5], [15.9, 0.5], [17.1, 0]);
  return componer(mover(x, y, z), girar("y", giro), girar("x", levanta));
}

function hojaDeBruno(t: number): Matriz {
  const x = numero(t, [2.4, 0.09], [3.4, 0.09], [3.6, 0.105], [4.2, 0.08], [13.9, 0.08], [15.7, 0.15], [16.6, 0.15], [18.3, 0.225]);
  const sube = numero(t, [24.4, 0], [25.4, 0.15], [26.6, 0.15], [27.4, 0]);
  const tiembla = sube > 0.02 ? vaiven(t, 5) * 0.012 : 0;
  // Se levanta más del lado de los chicos, para que la pintura caiga para el otro lado.
  return componer(mover(x, 0.6035 + sube, -0.42 + sube * 0.3), girar("y", -0.04), girar("x", sube * -2.4), girar("z", tiembla));
}

// En la hoja, "x" va de -0.5 a 0.5 de izquierda a derecha y "z", de lejos a cerca de quien dibuja.
const enHoja = (hoja: Matriz, x: number, z: number, y = 0.012): Punto => aplicar(hoja, [x * HOJA.ancho, y, z * HOJA.alto]);

function papel(hoja: Matriz): Cara[] {
  const [x, z] = [HOJA.ancho / 2, HOJA.alto / 2];
  return [plano(hoja, rectangulo(-x, -z, x, z), PAPEL), plano(hoja, rectangulo(-x, -z, x, z), PAPEL_DE_ATRAS, -0.0015)];
}

// Una casa con sol, árbol y pasto: veinte minutos de trabajo.
function dibujoDeBruno(hoja: Matriz): Cara[] {
  const pinta = (puntos: [number, number][], color: Color) =>
    plano(hoja, puntos.map(([x, z]) => [x * HOJA.ancho, z * HOJA.alto] as const), color, 0.001);
  const redondo = (x: number, z: number, r: number): [number, number][] =>
    Array.from({ length: 9 }, (_, i) => [x + Math.cos(i * 0.7) * r * 0.72, z + Math.sin(i * 0.7) * r]);
  return [
    pinta([[-0.46, 0.26], [0.46, 0.2], [0.46, 0.44], [-0.46, 0.44]], [142, 178, 108]),
    pinta([[-0.2, -0.06], [0.1, -0.06], [0.1, 0.27], [-0.2, 0.27]], [236, 196, 138]),
    pinta([[-0.26, -0.05], [-0.05, -0.32], [0.16, -0.05]], [198, 84, 58]),
    pinta([[-0.09, 0.08], [-0.01, 0.08], [-0.01, 0.27], [-0.09, 0.27]], [128, 82, 50]),
    pinta([[0.29, 0.0], [0.33, 0.0], [0.33, 0.25], [0.29, 0.25]], [132, 90, 56]),
    pinta(redondo(0.31, -0.06, 0.15), [96, 148, 80]),
    pinta(redondo(-0.36, -0.3, 0.11), [250, 200, 66]),
  ];
}

// Juli recién había empezado.
const dibujoDeJuli = (hoja: Matriz): Cara[] =>
  [
    [-0.3, -0.24, 0.12, -0.215],
    [-0.3, -0.1, 0.24, -0.075],
    [-0.3, 0.04, -0.02, 0.065],
  ].map(([x0, z0, x1, z1]) =>
    plano(hoja, rectangulo(x0! * HOJA.ancho, z0! * HOJA.alto, x1! * HOJA.ancho, z1! * HOJA.alto), LAPIZ, 0.001),
  );

// ---------- La pintura

// El borde de la mancha, visto desde arriba. Avanza más hacia la hoja de Bruno.
function mancha(t: number): [x: number, z: number][] {
  const radio = numero(t, [GOLPE + 0.1, 0], [GOLPE + 1, 0.085], [GOLPE + 3, 0.15], [GOLPE + 8, 0.2]);
  if (radio < 0.002) return [];
  return Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * Math.PI * 2;
    const r = radio * (1 + 0.16 * Math.sin(a * 3 + 1) + 0.12 * Math.sin(a * 5 + 2.4) + 0.3 * Math.cos(a - 0.5));
    return [0.055 + Math.cos(a) * r, -0.365 + Math.sin(a) * r * 0.78];
  });
}

// En abanico desde el centro, recortada para que no se salga de donde está.
function pintar(borde: readonly (readonly [number, number])[], m: Matriz, x: number, z: number, y: number): Cara[] {
  if (!borde.length) return [];
  const centro = [borde.reduce((s, p) => s + p[0], 0) / borde.length, borde.reduce((s, p) => s + p[1], 0) / borde.length] as const;
  return borde.flatMap((punto, i) => {
    const pedazo = recortar([centro, punto, borde[(i + 1) % borde.length]!], -x, -z, x, z);
    return pedazo.length > 2 ? [plano(m, pedazo, AZUL, y)] : [];
  });
}

function pinturaDerramada(t: number, juli: Matriz, bruno: Matriz): Cara[] {
  // Lo que mancha una hoja se queda en la hoja, aunque después la levanten.
  const enLaHoja = (hoja: Matriz, quieta: Matriz) => {
    const local = mancha(Math.min(t, 24.4)).map(([x, z]): [number, number] => {
      const [a, , c] = resta([x, 0, z], [quieta[3]!, 0, quieta[11]!]);
      return [quieta[0]! * a + quieta[8]! * c, quieta[2]! * a + quieta[10]! * c];
    });
    return pintar(local, hoja, HOJA.ancho / 2 + 0.004, HOJA.alto / 2 + 0.004, 0.002);
  };
  return [
    ...pintar(mancha(t).map(([x, z]) => [x, z - MESA.z] as const), mover(0, 0, MESA.z), MESA.ancho / 2, MESA.fondo / 2, MESA.alto + 0.001),
    ...enLaHoja(juli, juli),
    ...enLaHoja(bruno, hojaDeBruno(Math.min(t, 24.4))),
    // Los dedos de Juli, marcados en los bordes.
    ...(t > 24.3
      ? [-0.3, -0.24, -0.18, 0.12, 0.18, 0.24].map((x) =>
          plano(bruno, rectangulo((x - 0.02) * HOJA.ancho, 0.32 * HOJA.alto, (x + 0.02) * HOJA.ancho, 0.5 * HOJA.alto), AZUL, 0.003),
        )
      : []),
  ];
}

function frasco(t: number): Cara[] {
  // Cae hacia las hojas, rebota apenas y queda acostado.
  const caida = limitar((t - GOLPE) / 0.16);
  const rebote = t > GOLPE + 0.16 ? Math.max(0, Math.sin((t - GOLPE - 0.16) * 14)) * Math.exp(-(t - GOLPE) * 9) * 0.5 : 0;
  const angulo = (caida * caida - rebote) * (Math.PI / 2);
  const rueda = entre(t, GOLPE + 0.1, GOLPE + 0.7) * 0.03;
  // Gira sobre el borde de la base, hacia la mitad de la mesa.
  const hacia = girar("y", -0.45);
  const m = componer(mover(FRASCO.x + rueda, MESA.alto, FRASCO.z), hacia, mover(0, 0, -0.034), girar("x", -angulo), mover(0, 0, 0.034));
  const queda = 1 - entre(t, GOLPE, GOLPE + 2) * 0.55;
  return [
    ...cilindro(m, 0.034, 0.034, 0.066 * queda, AZUL, 12),
    // El vidrio de arriba, sin tapa.
    ...cilindro(componer(m, mover(0, 0.066 * queda, 0)), 0.036, 0.036, 0.09 - 0.066 * queda, [224, 226, 214], 12).slice(0, 12).map((cara) => ({ ...cara, dosLados: true })),
    // La tapa, al lado.
    ...cilindro(mover(FRASCO.x - 0.03, MESA.alto, -0.6), 0.037, 0.037, 0.016, [214, 206, 188], 12, [244, 238, 222]),
  ];
}

// El lápiz de Juli salta con el golpe.
function lapiz(t: number): Cara[] {
  const d = t - GOLPE;
  const salto = d > 0 && d < 0.5 ? Math.abs(Math.sin(d * 12)) * 0.035 * (1 - d * 2) : 0;
  const rueda = d > 0 ? entre(d, 0, 0.8) * 0.05 : 0;
  const m = componer(mover(-0.36 + rueda * 0.4, MESA.alto + 0.012 + salto, -0.605 + rueda), girar("y", 0.25 + rueda * 5));
  return caja(m, [0.13, 0.013, 0.013], [214, 74, 40]);
}

// ---------- Quién es quién

const ASPECTO = {
  juli: { cabeza: "juli", piel: [178, 116, 74] },
  bruno: { cabeza: "bruno", piel: [198, 134, 92] },
  sofi: { cabeza: "sofi", piel: [236, 184, 146] },
  carla: { cabeza: "carla", piel: [208, 150, 112], parada: true },
} satisfies Record<string, Aspecto>;

// Discuten por turnos, los dos igual: habla uno, habla el otro y después los dos a la vez.
const turno = (t: number, desde: number, hasta: number) => entre(t, desde, desde + 0.25) * (1 - entre(t, hasta - 0.25, hasta));
export const TURNOS = {
  juli: [[4.9, 6.1], [7.5, 8.5], [8.7, 10.1]],
  bruno: [[6.2, 7.4], [7.6, 8.6], [8.6, 10]],
} as const;
const habla = (quien: keyof typeof TURNOS, t: number) => Math.max(...TURNOS[quien].map(([desde, hasta]) => turno(t, desde, hasta)));
const bocaDe = (t: number, cuanto: number) => cuanto * (0.45 + 0.55 * Math.abs(vaiven(t, 2.3)));

function poseDeJuli(t: number, hoja: Matriz, bruno: Matriz): Pose {
  const discute = habla("juli", t);
  const enojo = numero(t, [1.8, 0], [3.4, 0.6], [4.6, 1], [12.4, 1], [13.4, 0], [GOLPE, 0], [19.6, 0], [20.2, -0.8]);
  const susto = entre(t, 19.8, 20.3);
  // En el borde de su hoja, del lado de ella.
  const izquierda = enHoja(hoja, -0.4, 0.34);
  const derecha = enHoja(hoja, 0.12, 0.42);
  // Frena la pintura con las palmas y después agarra la hoja de Bruno por el borde.
  const frena = entre(t, 21.4, 21.9);
  const agarra = entre(t, 23.8, 24.3);
  const empuja = vaiven(t, 0.9) * 0.008 * frena;
  const muestra = entre(t, 27.4, 28);
  const pintura = entre(t, 21.8, 22.3);
  const gesto: Punto = [-0.1 + 0.03 * vaiven(t, 1.6), 0.2 + 0.05 * vaiven(t, 2.1), 0.02];
  const mano = (sobreHoja: Punto, dique: Punto, borde: Punto, alAire: Punto, conGesto: number): Punto =>
    mezclar(
      mezclar(mezclar(suma(sobreHoja, [gesto[0] * conGesto, gesto[1] * conGesto, gesto[2] * conGesto]), suma(dique, [empuja, 0, 0]), frena), borde, agarra),
      alAire,
      muestra,
    );
  return {
    donde: JULI,
    inclina: numero(t, [0, 0.2], [4.6, 0.12], [10.2, 0.12], [11.4, 0.05], [15.9, 0.05], [17, 0.18], [21.2, 0.18], [21.9, 0.24], [27, 0.24], [27.6, 0.04]) + discute * 0.12,
    ladea: numero(t, [21.2, 0], [21.9, 0.22], [27, 0.22], [27.6, 0]) + discute * 0.05,
    gira: numero(t, [4.4, 0], [5, -0.22], [12.8, -0.22], [13.8, -0.1], [15.6, -0.1], [16.4, 0]),
    hombros: numero(t, [4.4, 0], [5, 0.8], [12.4, 0.8], [13.2, 0], [27.4, 0], [27.8, 0.7]),
    cabeza: {
      gira: numero(t, [4.4, 0], [5, -0.58], [13.6, -0.58], [14.4, -0.4], [15.8, -0.4], [16.4, 0], [19.8, 0], [20.3, -0.3], [27.4, -0.3], [28, 0]),
      baja: numero(t, [0, 0.5], [4.3, 0.5], [4.9, 0.05], [13.8, 0.05], [14.6, 0.4], [27.4, 0.4], [28, 0.02]),
    },
    izquierda: {
      donde: mano(izquierda, [0.06, 0.625, -0.5], enHoja(bruno, -0.24, 0.42), [-0.44, 0.79, -0.2], discute),
      pintura,
      ...(muestra > 0.5 ? { palma: "frente" as const } : {}),
    },
    derecha: {
      // Pasa el brazo por encima del frasco.
      ...(frena > 0.01 && muestra < 0.5 ? { codo: mezclar([-0.08, 0.62, -0.1], [-0.03, 0.77, -0.17], frena) } : {}),
      donde: mano(derecha, [0.12, 0.625, -0.36], enHoja(bruno, 0.18, 0.42), [-0.14, 0.78, -0.22], 0),
      pintura,
      ...(muestra > 0.5 ? { palma: "frente" as const } : {}),
    },
    cejas: enojo,
    boca: Math.max(bocaDe(t, discute), susto * (1 - entre(t, 21.6, 22.4)) * 0.6, muestra * 0.25),
    sonrisa: numero(t, [1.8, 0], [4, -1], [12.4, -1], [13.6, 1], [19.6, 1], [20, -1]),
  };
}

function poseDeBruno(t: number, hoja: Matriz): Pose {
  const discute = habla("bruno", t);
  const enojo = numero(t, [3, 0], [4.6, 1], [11.4, 1], [12.4, -0.2], [16, 0], [20.2, 0], [20.6, -0.8], [26.7, -0.8], [27, -1]);
  const corre = entre(t, 14, 14.8) * (1 - entre(t, 18.6, 19.4));
  const manotea = entre(t, 22.3, 22.8);
  const agarra = entre(t, 24.1, 24.6);
  const muestra = entre(t, 27.1, 27.7);
  const pintura = entre(t, 22.7, 23.2);
  const gesto: Punto = [0.1 - 0.03 * vaiven(t, 1.7), 0.2 + 0.05 * vaiven(t, 2.2), 0.02];
  const mano = (sobreHoja: Punto, sobrePintura: Punto, borde: Punto, alAire: Punto, conGesto: number): Punto =>
    mezclar(
      mezclar(mezclar(suma(sobreHoja, [gesto[0] * conGesto, gesto[1] * conGesto, gesto[2] * conGesto]), sobrePintura, manotea), borde, agarra),
      alAire,
      muestra,
    );
  // Empieza a correr la hoja lejos del frasco. Para terminar, la agarra de la otra punta. Después acomoda
  // las dos manos sobre su dibujo: el que ve el frasco volcado no tiene cómo saber quién fue.
  const estira = entre(t, 15.9, 16.6) * (1 - entre(t, 18.3, 18.85));
  const izquierda = enHoja(hoja, 0.18 - 0.52 * estira, 0.36 - 0.26 * estira);
  // Al estirarse para correr la hoja, el codo pasa justo por donde está el frasco.
  const pasada = entre(t, 16.7, 17.3) * (1 - entre(t, 21.8, 22.3));
  const codo = lugar(t, [17.2, [0.03, 0.7, -0.1]], [GOLPE, [0.02, 0.672, -0.205]], [18.3, [0.03, 0.68, -0.25]], [18.8, [0.17, 0.62, -0.06]]);
  const manoIzquierda = mano(izquierda, [0.15 + 0.02 * vaiven(t, 2), 0.625, -0.4], enHoja(hoja, 0.3, 0.42), [0.14, 0.78, -0.22], 0);
  const llora = t > 26.7 ? t - 26.7 : undefined;
  return {
    donde: BRUNO,
    inclina: numero(t, [0, 0.24], [4.6, 0.12], [10.2, 0.12], [14, 0.08], [15.6, 0.2], [18, 0.4], [18.7, 0.14], [21.8, 0.14], [22.4, 0.22], [27, 0.22], [27.6, 0.02]) + discute * 0.12,
    ladea: numero(t, [14, 0], [15.6, 0.06], [18, 0.12], [19, 0]) - discute * 0.05,
    gira: numero(t, [4.4, 0], [5, 0.22], [12.6, 0.22], [13.8, 0]),
    // Los sollozos le mueven los hombros.
    hombros: numero(t, [4.4, 0], [5, 0.9], [11.3, 0.9], [12.1, -0.5], [14, 0], [26.8, 0], [27.2, 0.7]) + (llora ? 0.25 * vaiven(t, 2.4) : 0),
    cabeza: {
      gira: numero(t, [4.4, 0], [5, 0.58], [12.6, 0.58], [13.6, -0.1], [16, -0.25], [20.3, -0.25], [20.7, 0.2], [27, 0.2], [27.5, 0]),
      baja: numero(t, [0, 0.5], [4.3, 0.5], [4.9, 0.05], [11.4, 0.05], [12, 0.22], [12.5, 0.02], [12.9, 0.2], [13.6, 0.4], [26.6, 0.45], [27.1, -0.12], [28.8, -0.12], [29.4, 0.04]),
    },
    izquierda: {
      donde: manoIzquierda,
      ...(pasada > 0.01 ? { codo: mezclar([0.1, 0.62, -0.08], codo, pasada) } : {}),
      pintura,
      ...(muestra > 0.5 ? { palma: "frente" as const } : {}),
    },
    derecha: {
      donde: mano(enHoja(hoja, 0.42, 0.24 - corre * 0.1), [0.23, 0.625, -0.36 + 0.02 * vaiven(t, 2.2)], enHoja(hoja, 0.46, 0.1), [0.44, 0.79, -0.2], discute),
      pintura,
      ...(muestra > 0.5 ? { palma: "frente" as const } : {}),
    },
    cejas: enojo,
    boca: Math.max(bocaDe(t, discute), entre(t, 11.4, 11.7) * (1 - entre(t, 12, 12.4)) * 0.3, turno(t, 12.5, 13.1) * 0.5, llora ? 0.7 + 0.3 * vaiven(t, 2.4) : 0),
    sonrisa: numero(t, [3, 0], [4, -1], [11.6, -1], [12.8, 0.6], [20.2, 0.6], [20.5, -1]),
    ...(llora === undefined ? {} : { llanto: llora }),
  };
}

// Los demás están en lo suyo, se dan vuelta por la pelea y después vuelven a su hoja.
const comun = (cabeza: Aspecto["cabeza"], piel: Color, tintePiel: Color, tintePelo: Color): Aspecto => ({
  cabeza,
  piel,
  tinte: { piel: tintePiel, pelo: tintePelo },
});
const COMPANEROS: readonly { donde: Punto; mira: number; seDaVuelta: number; vuelve: number | null; aspecto: Aspecto }[] = [
  { donde: [-1.15, 0, 0.5], mira: -1.15, seDaVuelta: 6.0, vuelve: 12.5, aspecto: comun("carla", [222, 170, 128], [272, 280, 286], [255, 300, 240]) },
  { donde: [1.15, 0, 0.5], mira: 1.15, seDaVuelta: 6.5, vuelve: 12.9, aspecto: comun("comun", [226, 166, 122], [290, 306, 326], [560, 420, 300]) },
  { donde: [-0.95, 0, 1.75], mira: -0.6, seDaVuelta: 7.0, vuelve: 13.1, aspecto: comun("sofi", [240, 190, 152], [255, 258, 262], [380, 420, 420]) },
  { donde: [1.0, 0, 1.75], mira: 0.6, seDaVuelta: 7.4, vuelve: 12.7, aspecto: comun("comun", [186, 124, 82], [235, 230, 224], [255, 240, 225]) },
  // Sofi es la única que sigue mirando.
  { donde: [0.03, 0, 1.35], mira: 0, seDaVuelta: 6.3, vuelve: null, aspecto: ASPECTO.sofi },
];
export const LUGAR_DE_SOFI = COMPANEROS[4]!.donde;

function companeros(t: number, sinSofi: boolean): Cara[] {
  return COMPANEROS.flatMap(({ donde: [x, y, z], mira, seDaVuelta, vuelve, aspecto }, i) => {
    const atento = entre(t, seDaVuelta, seDaVuelta + 0.45) * (vuelve === null ? 1 : 1 - entre(t, vuelve, vuelve + 0.6) + entre(t, 26.9, 27.3));
    const pose: Pose = {
      donde: [x, y, z],
      gira: mira * 0.3 * atento,
      inclina: 0.16 - 0.1 * atento,
      cabeza: { gira: mira * 0.7 * atento, baja: 0.62 - 0.6 * atento, ladea: (1 - atento) * 0.05 * vaiven(t + i, 0.3) },
      izquierda: { donde: [x - 0.13, 0.62, z - 0.28] },
      derecha: { donde: [x + 0.1 + (1 - atento) * 0.02 * vaiven(t + i, 1.1), 0.62, z - 0.32] },
      boca: vuelve === null ? 0.15 * atento : 0,
    };
    return [
      ...mesaChica(x, z - 0.42, 0.62),
      plano(mover(x, 0.606, z - 0.42), rectangulo(-0.16, -0.12, 0.16, 0.12), PAPEL),
      ...persona(aspecto, pose, sinSofi && vuelve === null ? "cabeza" : undefined),
    ];
  });
}

// La seño escribe en el pizarrón y se da vuelta con el grito.
function carla(t: number): Cara[] {
  const gira = entre(t, 27.5, 28.4);
  const escribe = 1 - entre(t, 27, 27.4);
  const donde: Punto = [0, 0, -2.6];
  const enElPizarron: Punto = [0.27 + 0.06 * vaiven(t, 0.8), 1.36 + 0.03 * vaiven(t, 1.7), -3.05];
  return persona(ASPECTO.carla, {
    donde,
    gira: gira * -3.1,
    cabeza: { gira: entre(t, 27.2, 27.5) * (1 - gira) * -0.7, baja: gira * 0.2 },
    hombros: entre(t, 27, 27.2) * (1 - gira) * 0.8,
    derecha: { donde: mezclar([0.27 * (1 - 2 * gira), 0.78, -2.62], enElPizarron, escribe) },
    boca: entre(t, 28.2, 28.6) * 0.8,
    cejas: gira * 0.3,
  });
}

// ---------- El aula

function mesaChica(x: number, z: number, ancho: number, fondo = 0.42): Cara[] {
  return [
    ...caja(mover(x, 0.585, z), [ancho, 0.03, fondo], MADERA),
    ...caja(mover(x, 0.52, z), [ancho * 0.92, 0.09, fondo * 0.86], [168, 114, 62]),
    ...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => caja(mover(x + a * (ancho / 2 - 0.03), 0.29, z + b * (fondo / 2 - 0.03)), [0.025, 0.56, 0.025], CANO))),
    sombra(x, z + 0.18, ancho * 0.75, 0.55),
  ];
}

const sombra = (x: number, z: number, rx: number, rz: number): Cara =>
  plano(mover(x, 0.004, z), Array.from({ length: 12 }, (_, i) => [Math.cos(i * 0.5236) * rx, Math.sin(i * 0.5236) * rz] as const), [96, 82, 64]);

const AULA: readonly Cara[] = [
  // El piso, en damero.
  ...Array.from({ length: 12 }, (_, i) =>
    Array.from({ length: 12 }, (_, j) => plano(mover(-3.6 + i * 0.6, 0, -3.2 + j * 0.6), rectangulo(0, 0, 0.6, 0.6), (i + j) % 2 ? [172, 150, 118] : [156, 134, 104])),
  ).flat(),
  // Paredes, con un zócalo más oscuro.
  ...caja(mover(0, 2, 4.05), [7.4, 2.4, 0.1], PARED),
  ...caja(mover(0, 0.4, 4.05), [7.4, 0.8, 0.12], ZOCALO),
  ...caja(mover(0, 2, -3.25), [7.4, 2.4, 0.1], PARED),
  ...caja(mover(0, 0.4, -3.25), [7.4, 0.8, 0.12], ZOCALO),
  ...[-1, 1].flatMap((lado) => [
    ...caja(mover(lado * 3.65, 2, 0.4), [0.1, 2.4, 7.4], PARED_DE_COSTADO),
    ...caja(mover(lado * 3.65, 0.4, 0.4), [0.12, 0.8, 7.4], ZOCALO),
  ]),
  // Dos ventanas a un costado y una cartelera al fondo.
  ...[-1, 1.6].flatMap((z) => [...caja(mover(-3.58, 1.7, z), [0.06, 1.2, 1.7], MARCO), ...caja(mover(-3.56, 1.7, z), [0.06, 1.08, 1.56], CIELO)]),
  ...caja(mover(1.2, 1.7, 3.98), [1.7, 0.9, 0.04], [94, 132, 100]),
  ...[0.7, 1.15, 1.65].flatMap((x, i) => caja(mover(x, 1.72 - (i % 2) * 0.1, 3.94), [0.32, 0.42, 0.02], ([[250, 240, 214], [248, 214, 128], [240, 176, 140]] as const)[i]!)),
  // El pizarrón.
  ...caja(mover(0, 1.5, -3.18), [3.2, 1.2, 0.05], MARCO),
  ...caja(mover(0, 1.5, -3.16), [3.06, 1.06, 0.05], [44, 84, 62]),
  ...[1.75, 1.55, 1.35].flatMap((y, i) => caja(mover(-0.5 - i * 0.12, y, -3.14), [1.1 - i * 0.24, 0.02, 0.03], TIZA)),
];

// El aula más tarde, ya limpia: todos sentados y la seño de frente, hablando o callada.
export function clase(t: number, habla: boolean): Cara[] {
  const sentado = (aspecto: Aspecto, [x, y, z]: Punto): Cara[] =>
    persona(aspecto, {
      donde: [x, y, z],
      inclina: 0.06,
      izquierda: { donde: [x - 0.12, 0.62, z - 0.3] },
      derecha: { donde: [x + 0.12, 0.62, z - 0.3] },
    });
  return [
    ...AULA,
    ...mesaChica(0, MESA.z, MESA.ancho, MESA.fondo),
    ...sentado(ASPECTO.juli, JULI),
    ...sentado(ASPECTO.bruno, BRUNO),
    ...COMPANEROS.flatMap(({ donde, aspecto }) => [...mesaChica(donde[0], donde[2] - 0.42, 0.62), ...sentado(aspecto, donde)]),
    ...persona(ASPECTO.carla, {
      donde: [0, 0, -2.5],
      gira: -Math.PI,
      cabeza: { baja: 0.08, ladea: habla ? 0.03 * vaiven(t, 0.4) : 0 },
      // Los brazos al costado. Con una mano acompaña lo que dice.
      izquierda: { donde: [0.27, 0.78, -2.48] },
      derecha: habla ? { donde: [-0.36, 1.16 + 0.03 * vaiven(t, 0.7), -2.28], palma: "frente" } : { donde: [-0.27, 0.78, -2.48] },
      boca: habla ? bocaDe(t, 1) : 0,
    }),
  ];
}

export interface Mirada {
  // La cámara está en los ojos de esa persona, así que no se dibuja su cabeza.
  desde?: "juli" | "sofi";
}

// Todo lo que hay en el aula en ese segundo.
export function aula(t: number, { desde }: Mirada = {}): Cara[] {
  const deJuli = hojaDeJuli(t);
  const deBruno = hojaDeBruno(t);
  return [
    ...AULA,
    ...mesaChica(0, MESA.z, MESA.ancho, MESA.fondo),
    ...papel(deBruno),
    ...dibujoDeBruno(deBruno),
    ...papel(deJuli),
    ...dibujoDeJuli(deJuli),
    ...pinturaDerramada(t, deJuli, deBruno),
    ...frasco(t),
    ...lapiz(t),
    ...persona(ASPECTO.juli, poseDeJuli(t, deJuli, deBruno), desde === "juli" ? "cabeza" : undefined),
    ...persona(ASPECTO.bruno, poseDeBruno(t, deBruno)),
    ...companeros(t, desde === "sofi"),
    ...carla(t),
  ];
}
