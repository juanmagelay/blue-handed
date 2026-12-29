import { CARAS } from "./cabezas";
import { cruz, resta, unitario, type Cara, type Color, type Punto } from "./formas";

// Dibuja caras planas, o con un dibujo encima, en una imagen chica, como las consolas de los noventa: pocos puntos, pocos colores
// y un tramado para los tonos del medio. No necesita placa de video.

export interface Camara {
  ojo: Punto;
  mira: Punto;
  // Ángulo de visión de arriba a abajo, en grados, en un cuadro de 4:3. Lo que entra ahí se ve siempre:
  // una pantalla más ancha muestra más a los costados y una más alta, más arriba y abajo.
  lente: number;
}

const CERCA = 0.05;
const LUZ = unitario([-0.45, 0.8, -0.4]);
// El fondo del aula se apaga un poco para que resalte lo que está cerca.
const BRUMA = { desde: 2.2, hasta: 9, color: [112, 104, 88] satisfies Color };
// Treinta y dos tonos por color.
const tono = (n: number) => (Math.min(251, Math.max(0, n)) + 4) & 0xf8;
// Reparte los tonos intermedios entre puntos vecinos.
const TRAMA = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n / 16 - 0.47) * 8);

interface Dibujo {
  esquinas: readonly [Esquina, Esquina, Esquina];
  luz: Color;
  suma: Color;
}
type Esquina = readonly [x: number, y: number];

export interface Lienzo {
  ancho: number;
  alto: number;
  // Rojo, verde, azul y opacidad de cada punto.
  puntos: Uint8ClampedArray<ArrayBuffer>;
  dibujar(caras: readonly Cara[], camara: Camara): void;
}

export function crearLienzo(ancho: number, alto: number): Lienzo {
  const puntos = new Uint8ClampedArray(ancho * alto * 4).fill(255);
  // Qué tan cerca está lo que ya se dibujó en cada punto.
  const cercania = new Float32Array(ancho * alto);

  // Un triángulo ya puesto en la pantalla. De cada vértice: x, y y la inversa de la distancia.
  // Con un dibujo, el color de cada punto sale de la imagen, y la luz y la bruma se le suman.
  const triangulo = (a: Punto, b: Punto, c: Punto, [r, g, z]: Color, dibujo?: Dibujo) => {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (area === 0) return;
    const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0])));
    const x1 = Math.min(ancho - 1, Math.floor(Math.max(a[0], b[0], c[0])));
    const y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1])));
    const y1 = Math.min(alto - 1, Math.floor(Math.max(a[1], b[1], c[1])));
    // Cuánto pesa cada vértice en un punto, y cuánto cambia al pasar al de al lado.
    const du = (b[1] - c[1]) / area;
    const dv = (c[1] - a[1]) / area;
    const dCerca = du * a[2] + dv * b[2] - (du + dv) * c[2];
    for (let y = y0; y <= y1; y++) {
      const u0 = ((b[0] - x0) * (c[1] - y) - (b[1] - y) * (c[0] - x0)) / area;
      const v0 = ((c[0] - x0) * (a[1] - y) - (c[1] - y) * (a[0] - x0)) / area;
      const w0 = 1 - u0 - v0;
      // De dónde a dónde va el triángulo en este renglón.
      let desde = 0;
      let hasta = x1 - x0;
      for (const [peso, cambio] of [[u0, du], [v0, dv], [w0, -du - dv]] as const) {
        if (cambio > 0) desde = Math.max(desde, Math.ceil(-peso / cambio - 1e-6));
        else if (cambio < 0) hasta = Math.min(hasta, Math.floor(-peso / cambio + 1e-6));
        else if (peso < 0) hasta = -1;
      }
      let cerca = u0 * a[2] + v0 * b[2] + w0 * c[2] + desde * dCerca;
      if (dibujo) {
        const { esquinas: [p, q, s], luz: [lr, lg, lz], suma: [sr, sg, sz] } = dibujo;
        for (let x = x0 + desde, i = y * ancho + x; x <= x0 + hasta; x++, i++, cerca += dCerca) {
          if (cerca <= cercania[i]!) continue;
          cercania[i] = cerca;
          // Cuánto pesa cada esquina, corregido por la distancia: si no, la cara se deforma de costado.
          const u = ((u0 + (x - x0) * du) * a[2]) / cerca;
          const v = ((v0 + (x - x0) * dv) * b[2]) / cerca;
          const w = 1 - u - v;
          const ix = Math.min(CARAS.ancho - 1, Math.max(0, (p[0] * u + q[0] * v + s[0] * w) | 0));
          const iy = Math.min(CARAS.alto - 1, Math.max(0, (p[1] * u + q[1] * v + s[1] * w) | 0));
          const o = (iy * CARAS.ancho + ix) * 3;
          const trama = TRAMA[(y & 3) * 4 + (x & 3)]!;
          puntos[i * 4] = tono(CARAS.puntos[o]! * lr + sr + trama);
          puntos[i * 4 + 1] = tono(CARAS.puntos[o + 1]! * lg + sg + trama);
          puntos[i * 4 + 2] = tono(CARAS.puntos[o + 2]! * lz + sz + trama);
        }
        continue;
      }
      for (let x = x0 + desde, i = y * ancho + x; x <= x0 + hasta; x++, i++, cerca += dCerca) {
        if (cerca <= cercania[i]!) continue;
        cercania[i] = cerca;
        const trama = TRAMA[(y & 3) * 4 + (x & 3)]!;
        puntos[i * 4] = tono(r + trama);
        puntos[i * 4 + 1] = tono(g + trama);
        puntos[i * 4 + 2] = tono(z + trama);
      }
    }
  };

  return {
    ancho,
    alto,
    puntos,

    dibujar(caras, { ojo, mira, lente }) {
      cercania.fill(0);
      for (let i = 0; i < puntos.length; i += 4) puntos.set(BRUMA.color, i);

      const frente = unitario(resta(mira, ojo));
      // Mirando derecho hacia abajo, el pizarrón queda arriba.
      const derecha = unitario(cruz(frente, Math.abs(frente[1]) > 0.999 ? [0, 0, -1] : [0, 1, 0]));
      const arriba = cruz(derecha, frente);
      const proporcion = ancho / alto;
      const zoom = (alto / 2 / Math.tan((lente * Math.PI) / 360)) * Math.min(1, proporcion / (4 / 3));
      const punto = (eje: Punto, d: Punto) => eje[0] * d[0] + eje[1] * d[1] + eje[2] * d[2];

      for (const { puntos: esquinas, color, dosLados, imagen, hacia } of caras) {
        const [p0, p1, p2] = esquinas;
        if (!p0 || !p1 || !p2) continue;
        const cruda = cruz(resta(p1, p0), resta(p2, p0));
        const deEspaldas = punto(cruda, resta(ojo, p0)) <= 0;
        if (deEspaldas && !dosLados) continue;
        let normal = unitario(hacia ?? cruda);
        if (deEspaldas && !hacia) normal = [-normal[0], -normal[1], -normal[2]];

        // A la vista de la cámara, y sin lo que queda detrás de ella.
        let vista = esquinas.map((p): Punto => {
          const d = resta(p, ojo);
          return [punto(derecha, d), punto(arriba, d), punto(frente, d)];
        });
        if (vista.some((p) => p[2] < CERCA)) {
          if (imagen) continue;
          vista = cortarLoDeAtras(vista);
        }
        if (vista.length < 3) continue;

        const lejos = vista.reduce((total, p) => total + p[2], 0) / vista.length;
        const luz = 0.64 + 0.08 * normal[1] + 0.34 * Math.max(0, punto(normal, LUZ));
        const bruma = Math.min(0.75, Math.max(0, (lejos - BRUMA.desde) / (BRUMA.hasta - BRUMA.desde)));
        const sumaBruma = BRUMA.color.map((c) => c * bruma) as unknown as Color;
        const conLuz = color.map((c, i) => c * luz * (1 - bruma) + sumaBruma[i]!) as unknown as Color;
        const enPantalla = vista.map(
          ([x, y, z]): Punto => [(ancho - 1) / 2 + (x / z) * zoom, (alto - 1) / 2 - (y / z) * zoom, 1 / z],
        );
        if (imagen) {
          const [a, b, c] = enPantalla;
          const luzDeCara = color.map((n) => (n / 255) * luz * (1 - bruma)) as unknown as Color;
          triangulo(a!, b!, c!, conLuz, { esquinas: [imagen[0]!, imagen[1]!, imagen[2]!], luz: luzDeCara, suma: sumaBruma });
          continue;
        }
        for (let i = 2; i < enPantalla.length; i++) triangulo(enPantalla[0]!, enPantalla[i - 1]!, enPantalla[i]!, conLuz);
      }
    },
  };
}

function cortarLoDeAtras(puntos: readonly Punto[]): Punto[] {
  return puntos.flatMap((punto, i) => {
    const antes = puntos.at(i - 1)!;
    const cruce = (): Punto => {
      const k = (CERCA - antes[2]) / (punto[2] - antes[2]);
      return [antes[0] + (punto[0] - antes[0]) * k, antes[1] + (punto[1] - antes[1]) * k, CERCA];
    };
    if (punto[2] >= CERCA) return antes[2] >= CERCA ? [punto] : [cruce(), punto];
    return antes[2] >= CERCA ? [cruce()] : [];
  });
}
