import { apagar, azarDe, Banda, conEco, crearPista, entre, HZ, poner, sierra, sinGraves, suave, sumarModo, type Azar, type Onda, type Pista } from "./sintesis";

// El tema de Manos en la masa. Compuesto para este juego. Una marcha escolar en re menor, con flauta dulce, cuerdas punteadas,
// un colchón de cuerdas y un timbal. Son dos medios: el primero sube como una pregunta y el segundo contesta más cálido.

// ---------- Cómo se escribe: "D5:1.5" es la nota y cuántos pulsos dura. "-" es silencio.

const SEMITONOS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function hzDe(nota: string): number {
  const [, letra, signo, octava] = /^([A-G])([#b]?)(\d)$/.exec(nota) ?? [];
  if (!letra) throw new Error(`No es una nota: ${nota}`);
  const semitono = SEMITONOS[letra]! + (signo === "#" ? 1 : signo === "b" ? -1 : 0) + 12 * (Number(octava) + 1);
  return 440 * 2 ** ((semitono - 69) / 12);
}

export interface NotaEscrita {
  nota: string;
  pulso: number;
  dura: number;
}

export function leer(compases: readonly string[], porCompas = 4): NotaEscrita[] {
  return compases.flatMap((compas, n) => {
    let pulso = n * porCompas;
    const notas = compas.split(" ").map((escrita) => {
      const [nota = "", dura = "1"] = escrita.split(":");
      const lugar = { nota, pulso, dura: Number(dura) };
      pulso += lugar.dura;
      return lugar;
    });
    if (Math.abs(pulso - (n + 1) * porCompas) > 1e-6) throw new Error(`El compás ${n + 1} no suma: ${compas}`);
    return notas.filter(({ nota }) => nota !== "-");
  });
}

// Un acorde: el bajo y las tres notas de arriba. Dos en el mismo compás van separados con una barra.
export interface Acorde {
  pulso: number;
  dura: number;
  bajo: string;
  arriba: string[];
}

export const leerAcordes = (compases: readonly string[], porCompas = 4): Acorde[] =>
  compases.flatMap((compas, n) => {
    const partes = compas.split(" | ");
    const dura = porCompas / partes.length;
    return partes.map((parte, i) => {
      const [bajo = "", ...arriba] = parte.split(" ");
      return { pulso: n * porCompas + i * dura, dura, bajo, arriba };
    });
  });

export interface Partitura {
  melodia: readonly string[];
  acordes: readonly string[];
}

export const COMPLETO: Partitura = {
  melodia: [
    // La pregunta.
    "D5:1.5 E5:.5 F5 A5",
    "G5:1.5 F5:.5 E5:2",
    "F5:1.5 G5:.5 A5 D6",
    "B5:3 -",
    "Bb5:1.5 A5:.5 G5 Bb5",
    "A5:1.5 G5:.5 F5:2",
    "E5:1.5 F5:.5 G5 Bb5",
    "A5:3 -",
    // La respuesta, en mayor, que vuelve al principio.
    "C6:1.5 A5:.5 F5 A5",
    "G5:1.5 A5:.5 G5:2",
    "F5:1.5 G5:.5 A5 F5",
    "E5:3 -",
    "D6:1.5 C6:.5 Bb5 D6",
    "C6:1.5 Bb5:.5 A5:2",
    "Bb5:1.5 A5:.5 G5 E5",
    "D5:3 -",
  ],
  acordes: [
    "D3 A3 D4 F4",
    "C#3 A3 E4 G4",
    "C3 A3 C4 F4",
    "B2 B3 D4 G4",
    "Bb2 Bb3 D4 G4",
    "A2 A3 D4 F4",
    "G2 Bb3 D4 E4",
    "A2 A3 C#4 E4",
    "F3 A3 C4 F4",
    "E3 G3 C4 E4",
    "D3 A3 D4 F4",
    "C3 A3 C4 E4",
    "Bb2 Bb3 D4 F4",
    "A2 A3 C4 F4",
    "G2 Bb3 D4 G4 | A2 A3 C#4 G4",
    "D3 A3 D4 F4",
  ],
};

// La misma pregunta en re mayor, y esta vez se contesta.
export const GANASTE: Partitura = {
  melodia: ["D5:1.5 E5:.5 F#5 A5", "G5:1.5 F#5:.5 E5:2", "F#5:1.5 G5:.5 A5 D6", "B5 D6 C#6:1.5 E6:.5", "D6:4"],
  acordes: ["D3 A3 D4 F#4", "C#3 A3 E4 G4", "B2 B3 D4 F#4", "G2 B3 D4 G4 | A2 A3 C#4 G4", "D3 A3 D4 F#4"],
};

// La pregunta sola, más grave y más lenta. Se queda en el acorde que pide seguir, y no sigue.
export const PERDISTE: Partitura = {
  melodia: ["D4:1.5 E4:.5 F4 A4", "G4:1.5 F4:.5 E4:2", "Bb4:1.5 A4:.5 G4 F4", "E4:4"],
  acordes: ["D3 A3 D4 F4", "C#3 A3 E4 G4", "Bb2 Bb3 D4 G4", "A2 A3 C#4 E4"],
};

// ---------- Los instrumentos

function flauta(hz: number, dura: number, azar: Azar): Onda {
  const suelta = 0.09;
  const onda = new Float32Array(Math.ceil((dura + suelta) * HZ));
  const aire = new Banda();
  aire.poner(Math.min(hz * 2, 3200), 900);
  let fase = 0;
  for (let i = 0; i < onda.length; i++) {
    const t = i / HZ;
    // El vibrato llega recién cuando la nota se sostiene, y la nota entra apenas por debajo.
    const vibra = Math.sin(2 * Math.PI * 5.1 * t) * suave((t - 0.28) / 0.4);
    fase += (hz * (1 + 0.004 * vibra - 0.018 * Math.exp(-t / 0.018))) / HZ;
    const f = 2 * Math.PI * fase;
    const tono = Math.sin(f) + 0.2 * Math.sin(2 * f) + 0.11 * Math.sin(3 * f) + 0.03 * Math.sin(4 * f);
    const soplo = aire.pasar(azar() * 2 - 1) * (0.1 + 0.5 * Math.exp(-t / 0.03));
    const forma = suave(t / 0.05) * suave((dura + suelta - t) / suelta) * (0.86 + 0.14 * Math.exp(-t / 0.3));
    onda[i] = (tono * (1 + 0.05 * vibra) + soplo) * forma;
  }
  return onda;
}

// Una cuerda punteada, sin arco. Los tonos de arriba se apagan antes.
function punteo(hz: number, tau: number, azar: Azar): Onda {
  const onda = new Float32Array(Math.ceil(tau * 5 * HZ));
  const cae = tau * Math.min(1.3, Math.sqrt(220 / hz));
  for (let n = 1; n <= 9; n++) {
    sumarModo(onda, 0, hz * n * Math.sqrt(1 + 0.0002 * n * n), (0.9 * Math.sin(n * Math.PI * 0.23)) / n ** 0.9, cae / (1 + 0.45 * (n - 1)));
  }
  let dedo = 0;
  for (let i = 0; i < HZ * 0.012; i++) {
    dedo += (azar() * 2 - 1 - dedo) * 0.3;
    onda[i]! += dedo * 0.25 * suave(i / 30) * (1 - i / (HZ * 0.012));
  }
  return onda;
}

function cuerdas(hz: number, dura: number, azar: Azar): Onda {
  const suelta = 0.35;
  const onda = new Float32Array(Math.ceil((dura + suelta) * HZ));
  const voces = [-0.0035, 0, 0.004].map((corrida) => ({ hz: hz * (1 + corrida), fase: azar(), baile: azar() * 6 }));
  let a = 0;
  let b = 0;
  for (let i = 0; i < onda.length; i++) {
    const t = i / HZ;
    let suma = 0;
    for (const voz of voces) {
      const paso = (voz.hz * (1 + 0.0018 * Math.sin(2 * Math.PI * 4.6 * t + voz.baile))) / HZ;
      voz.fase += paso;
      if (voz.fase >= 1) voz.fase -= 1;
      suma += sierra(voz.fase, paso);
    }
    a += (suma / 3 - a) * 0.24;
    b += (a - b) * 0.24;
    onda[i] = b * suave(t / 0.22) * suave((dura + suelta - t) / suelta);
  }
  return onda;
}

function timbal(hz: number, azar: Azar): Onda {
  const onda = new Float32Array(Math.ceil(1.6 * HZ));
  [[1, 1, 0.42], [1.5, 0.55, 0.3], [1.98, 0.35, 0.2], [2.44, 0.2, 0.14]].forEach(([veces, volumen, tau]) =>
    sumarModo(onda, 0, hz * veces!, volumen!, tau!),
  );
  let parche = 0;
  for (let i = 0; i < HZ * 0.03; i++) {
    parche += (azar() * 2 - 1 - parche) * 0.12;
    onda[i]! += parche * 0.8 * suave(i / 40) * (1 - i / (HZ * 0.03));
  }
  return onda;
}

// ---------- Las tres versiones

interface Mezcla {
  // En qué segundo cae cada pulso.
  cuando: (pulso: number) => number;
  segundos: number;
  vuelve: boolean;
  flauta: number;
  cuerdas: (compas: number) => number;
  // En qué pulsos del compás suena el bajo y en cuáles el acorde.
  bajo: readonly number[];
  acorde: readonly number[];
  punteo: number;
  // El pulso, la nota y el volumen de cada golpe.
  timbal: readonly [pulso: number, nota: string, volumen: number][];
  // Las cuerdas contestan cuando la flauta se calla.
  contesta: readonly string[];
  // Desde qué compás las cuerdas punteadas dejan de marcar el paso y queda solo el acorde largo.
  frena: number;
}

const COMPAS = 4;

function tocar({ melodia, acordes }: Partitura, m: Mezcla): Pista {
  const azar = azarDe(1978);
  const pista = crearPista(m.segundos, m.vuelve);
  const largo = (pulso: number, dura: number) => m.cuando(pulso + dura) - m.cuando(pulso);
  // Nadie toca dos notas exactamente igual de fuerte.
  const mano = () => entre(azar, 0.92, 1.05);

  for (const { nota, pulso, dura } of leer(melodia)) {
    const fuerte = pulso % COMPAS === 0 ? 1.06 : dura < 1 ? 0.86 : 0.96;
    // Un respiro entre nota y nota.
    poner(pista, flauta(hzDe(nota), largo(pulso, dura) - 0.05, azar), m.cuando(pulso), 0.2 * m.flauta * fuerte * mano(), -0.12);
  }
  for (const { pulso, dura, bajo, arriba } of leerAcordes(acordes)) {
    const compas = Math.floor(pulso / COMPAS);
    arriba.forEach((nota, i) =>
      poner(pista, cuerdas(hzDe(nota), largo(pulso, dura), azar), m.cuando(pulso), 0.17 * m.cuerdas(compas), [-0.55, 0.1, 0.55][i]),
    );
    poner(pista, cuerdas(hzDe(bajo), largo(pulso, dura), azar), m.cuando(pulso), 0.14 * m.cuerdas(compas), 0);
    const ultimo = compas >= m.frena;
    for (const tiempo of ultimo ? [0] : m.bajo) {
      if (tiempo < pulso % COMPAS || tiempo >= (pulso % COMPAS) + dura) continue;
      const cual = compas * COMPAS + tiempo;
      poner(pista, punteo(hzDe(bajo), 0.42, azar), m.cuando(cual), 0.42 * m.punteo * (tiempo === 0 ? 1.1 : 0.9) * mano(), 0.05);
    }
    for (const tiempo of ultimo ? [0] : m.acorde) {
      if (tiempo < pulso % COMPAS || tiempo >= (pulso % COMPAS) + dura) continue;
      const cual = compas * COMPAS + tiempo;
      // Casi juntas, como quien pasa la mano.
      arriba.forEach((nota, i) =>
        poner(pista, punteo(hzDe(nota), ultimo ? 0.5 : 0.24, azar), m.cuando(cual) + i * (ultimo ? 0.07 : 0.009), 0.17 * m.punteo * mano(), 0.3),
      );
    }
  }
  for (const escrita of m.contesta) {
    const [pulso = "", nota = ""] = escrita.split(" ");
    poner(pista, punteo(hzDe(nota), 0.26, azar), m.cuando(Number(pulso)), 0.2 * m.punteo * mano(), 0.38);
  }
  for (const [pulso, nota, volumen] of m.timbal) poner(pista, timbal(hzDe(nota), azar), m.cuando(pulso), 0.34 * volumen, 0.18);
  return pista;
}

const parejo = (porMinuto: number) => (pulso: number) => (pulso * 60) / porMinuto;

export function temaDeInicio(): Pista {
  const cuando = parejo(92);
  const pista = tocar(COMPLETO, {
    cuando,
    segundos: cuando(COMPLETO.melodia.length * COMPAS),
    vuelve: true,
    flauta: 1,
    cuerdas: (compas) => (compas < 8 ? 0.75 : 1.15),
    bajo: [0, 2],
    acorde: [1, 3],
    punteo: 1,
    timbal: [[0, "D3", 1], [16, "D3", 0.7], [30, "A2", 0.6], [31, "A2", 0.75], [31.5, "A2", 0.75], [32, "D3", 0.7], [48, "D3", 0.7], [62, "A2", 0.6], [63, "A2", 0.8], [63.5, "A2", 0.8]],
    contesta: ["14 G4", "14.5 B4", "15 D5", "30 E4", "30.5 A4", "31 C#5", "46 E4", "46.5 A4", "47 C5", "62 F4", "62.5 E4", "63 D4"],
    frena: 99,
  });
  conEco(pista, 0.32, 0.74, 0.45);
  apagar(pista, 6500);
  sinGraves(pista, 45);
  return pista;
}

export function temaDeGanaste(): Pista {
  // Se estira apenas antes de resolver.
  const pulso = 60 / 96;
  const cuando = (p: number) => p * pulso + Math.max(0, Math.min(p, 16) - 14) * 0.13;
  const pista = tocar(GANASTE, {
    cuando,
    segundos: 14.5,
    vuelve: false,
    flauta: 1,
    cuerdas: () => 1.35,
    bajo: [0, 2],
    acorde: [1, 3],
    punteo: 1,
    timbal: [[0, "D3", 0.8], [15, "A2", 0.6], [15.5, "A2", 0.7], [16, "D3", 1]],
    contesta: ["17 F#4", "17.5 A4", "18 D5", "18.5 F#5", "19 A5"],
    frena: 4,
  });
  conEco(pista, 0.36, 0.76, 0.45);
  apagar(pista, 6000);
  sinGraves(pista, 45);
  callarAlFinal(pista, 1.2);
  return pista;
}

export function temaDePerdiste(): Pista {
  const cuando = parejo(66);
  const pista = tocar(PERDISTE, {
    cuando,
    segundos: 15,
    vuelve: false,
    // Toca en el mismo registro que las cuerdas: necesita más lugar.
    flauta: 1.5,
    cuerdas: () => 0.8,
    bajo: [0],
    acorde: [2],
    punteo: 0.9,
    timbal: [[0, "D3", 0.7], [12, "A2", 0.7]],
    contesta: [],
    frena: 3,
  });
  conEco(pista, 0.42, 0.8, 0.5);
  // La lapicera y la hoja suenan arriba de 1700 Hz: ese lugar queda libre para ellas.
  apagar(pista, 1500, 3);
  sinGraves(pista, 45);
  callarAlFinal(pista, 1.5);
  return pista;
}

// Que el eco termine de irse y no se corte.
function callarAlFinal({ izquierda, derecha }: Pista, segundos: number): void {
  const total = izquierda.length;
  const cuantas = Math.round(segundos * HZ);
  for (let i = total - cuantas; i < total; i++) {
    const k = suave((total - 1 - i) / cuantas);
    izquierda[i] = izquierda[i]! * k;
    derecha[i] = derecha[i]! * k;
  }
}
