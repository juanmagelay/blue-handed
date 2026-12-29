// La garganta: un tren de pulsos con el tono de la voz y un soplo, cada uno pasado por un filtro que cambia todo el tiempo.
//
// Adaptado de tiny-voca (Muhammed Nazeem), Alpa (77ethers) y alpa-es (Francisco Carlos Erra), licencia Apache 2.0,
// ver public/voces/LICENCIAS.txt. Cambios: pasado a TypeScript, y la talla, que corre las resonancias para que hable alguien más chico o más grande.

import { fourier, type Numeros } from "./cuentas";
import type { Grupo } from "./fonemas";

export interface Medidas {
  sample_rate: number;
  hop: number;
  synth_fft: number;
  synth_hop: number;
  noise_fft: number;
  noise_hop: number;
  cep_causal: number;
  cep_anti: number;
  noise_cep: number;
  harmonic_limit: number;
}

export interface Pedido {
  medidas: Medidas;
  cuadros: number;
  // Un tono por cuadro, en Hz.
  tono: Numeros;
  // Si en ese cuadro vibran las cuerdas vocales.
  vibra: readonly boolean[];
  grupo: readonly Grupo[];
  vocal: readonly boolean[];
  // Lo que imaginó la red: el filtro de los pulsos y el del soplo.
  pulsos: Numeros;
  soplo: Numeros;
  // Cuánto se corren las resonancias. 1 es la persona adulta de la voz original y más de 1 es alguien más chico.
  talla: number;
  azar: (cuantos: number, serie: number) => Numeros;
}

// Los retoques que hace alpa-es al hablar, para que las consonantes no suenen metálicas.
const HASTA_DONDE_VIBRA = { golpe: 1000, abierto: 4500 };
const AFILA = { cuanto: 1.6, desde: 8, hasta: 40 };
const SOPLO_EN_VOCALES = 10 ** (-15 / 10);
const BRILLO = 4;
const BANDAS = [0, 1000, 2500, 5000, Infinity];
const CENTROS = [500, 1750, 3750, 8500];
const TODO_PULSO = 1e6;
const TODO_SOPLO = -1e5;

const escalon = (n: number) => (n === 0 ? 2 : 1 / (1 + n / 4));

export function sonar(pedido: Pedido): Numeros {
  const { medidas: m, cuadros, vocal } = pedido;
  const muestras = cuadros * m.hop;
  const armonico = filtrarPulsos(pedido);
  const soplo = filtrarSoplo(pedido);
  // En una vocal, el soplo no puede taparla.
  const cuanto = new Float64Array(cuadros).fill(1);
  for (let t = 0; t < cuadros; t++) {
    if (!vocal[t]) continue;
    let voz = 0;
    let aire = 0;
    for (let n = t * m.hop; n < (t + 1) * m.hop; n++) {
      voz += armonico[n]! ** 2;
      aire += soplo[n]! ** 2;
    }
    cuanto[t] = Math.sqrt(Math.min(1, (voz * SOPLO_EN_VOCALES) / Math.max(aire, 1e-20 * m.hop)));
  }
  const parejo = suavizar(cuanto);
  for (let n = 0; n < muestras; n++) {
    const lugar = Math.min(Math.max((n + 0.5) / m.hop - 0.5, 0), cuadros - 1);
    const abajo = Math.floor(lugar);
    const arriba = Math.min(abajo + 1, cuadros - 1);
    armonico[n]! += soplo[n]! * (parejo[abajo]! + (lugar - abajo) * (parejo[arriba]! - parejo[abajo]!));
  }
  return conBrillo(armonico, m.sample_rate);
}

// El promedio de cada uno con sus dos vecinos.
function suavizar(x: Float64Array): Float64Array {
  return x.map((v, i) => (x[Math.max(i - 1, 0)]! + v + x[Math.min(i + 1, x.length - 1)]!) / 3);
}

const ventanaDe = (largo: number) => Float64Array.from({ length: largo }, (_, n) => 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / largo));

// Corta la onda en ventanas, deja que alguien le cambie las frecuencias a cada una y las vuelve a unir.
function porVentanas(muestras: number, largo: number, salto: number, ventanas: number, armar: (v: number, ventana: Float64Array, re: Float64Array, im: Float64Array) => void): Numeros {
  const medio = largo / 2;
  const ventana = ventanaDe(largo);
  const re = new Float64Array(largo);
  const im = new Float64Array(largo);
  const suma = new Float64Array(ventanas * salto + largo);
  const peso = new Float64Array(suma.length);
  for (let v = 0; v < ventanas; v++) {
    armar(v, ventana, re, im);
    // El conjugado, para volver con la misma cuenta de ida.
    for (let k = 0; k <= medio; k++) {
      im[k] = -im[k]!;
      if (k > 0 && k < medio) {
        re[largo - k] = re[k]!;
        im[largo - k] = -im[k]!;
      }
    }
    fourier(re, im);
    for (let n = 0; n < largo; n++) {
      suma[v * salto + n]! += (re[n]! / largo) * ventana[n]!;
      peso[v * salto + n]! += ventana[n]! ** 2;
    }
  }
  const sale = new Float32Array(muestras);
  for (let n = 0; n < muestras; n++) sale[n] = suma[n + medio]! / peso[n + medio]!;
  return sale;
}

// Las frecuencias de una ventana de la onda.
function analizar(onda: Numeros, desde: number, ventana: Float64Array, re: Float64Array, im: Float64Array): void {
  for (let n = 0; n < re.length; n++) re[n] = desde + n >= 0 && desde + n < onda.length ? onda[desde + n]! * ventana[n]! : 0;
  im.fill(0);
  fourier(re, im);
}

// Lee una curva en un lugar que puede caer entre dos puntos.
function entrePuntos(curva: Float64Array, lugar: number, ultimo: number): number {
  const abajo = Math.floor(lugar);
  if (abajo >= ultimo) return curva[ultimo]!;
  return curva[abajo]! + (lugar - abajo) * (curva[abajo + 1]! - curva[abajo]!);
}

const limitar = (x: number) => Math.min(Math.max(x, -14), 6);

function filtrarPulsos({ medidas: m, cuadros, tono, vibra, grupo, pulsos: h, talla, azar }: Pedido): Numeros {
  const largo = m.synth_fft;
  const medio = largo / 2;
  const pasos = m.hop / m.synth_hop;
  const muestras = cuadros * m.hop;
  const ancho = m.cep_causal + m.cep_anti + pasos;
  const hz = Float64Array.from({ length: medio + 1 }, (_, k) => (k * m.sample_rate) / largo);
  const tren = trenDePulsos(tono, m);
  const aire = azar(muestras, 1).map((x) => x * Math.sqrt(0.5 / m.harmonic_limit));
  const sinRetumbar = hz.map((f) => 1 / (1 + Math.exp((90 - f) / 12)));

  // Hasta qué frecuencia va el pulso en cada ventana. De ahí para arriba va el soplo.
  const limite = Array.from({ length: cuadros }, (_, t) => {
    switch (grupo[t]!) {
      case "abierto":
        return HASTA_DONDE_VIBRA.abierto * talla;
      case "golpe":
        return HASTA_DONDE_VIBRA.golpe;
      case "siseo":
        return TODO_SOPLO;
      case "aire":
        return vibra[t] ? HASTA_DONDE_VIBRA.golpe : TODO_SOPLO;
      case "pausa":
        return TODO_PULSO;
    }
  });
  const ventanas = pasos * cuadros + 3;
  const cuadroDe = (v: number) => Math.floor(Math.min(v, pasos * cuadros - 1) / pasos);
  const pulsoEn = (v: number, k: number) => {
    const donde = limite[cuadroDe(Math.min(Math.max(v, 0), ventanas - 1))]!;
    const x = (donde - hz[k]!) / (donde > 2000 ? 350 : 120);
    return x > 40 ? 1 : x < -40 ? 0 : 1 / (1 + Math.exp(-x));
  };

  const [cr, ci, sr, si] = [0, 1, 2, 3].map(() => new Float64Array(largo)) as [Float64Array, Float64Array, Float64Array, Float64Array];
  const [ar, ai] = [new Float64Array(largo), new Float64Array(largo)];
  return porVentanas(muestras, largo, m.synth_hop, ventanas, (v, ventana, re, im) => {
    const parte = Math.min(v, pasos * cuadros - 1);
    const aca = Math.floor(parte / pasos);
    const sigue = Math.min(Math.floor((parte + 1) / pasos), cuadros - 1);
    const cepstrum = (afila: number, r: Float64Array, i: Float64Array) => {
      r.fill(0);
      i.fill(0);
      for (let c = 0; c < m.cep_causal; c++) {
        const mas = c >= AFILA.desde && c < AFILA.hasta ? afila : 1;
        r[c] = 0.5 * (h[aca * ancho + c]! + h[sigue * ancho + c]!) * escalon(c) * mas;
      }
      for (let c = 0; c < m.cep_anti; c++) {
        const mas = c >= AFILA.desde - 1 && c < AFILA.hasta - 1 ? afila : 1;
        const lugar = m.cep_causal + c;
        r[largo - 1 - c] = 0.5 * (h[aca * ancho + lugar]! + h[sigue * ancho + lugar]!) * escalon(c + 1) * mas;
      }
      r[0]! += h[aca * ancho + m.cep_causal + m.cep_anti + (parte % pasos)]!;
      fourier(r, i);
    };
    cepstrum(1, cr, ci);
    if (grupo[aca] === "abierto") {
      // Afila las resonancias y le devuelve a cada zona la fuerza que tenía.
      cepstrum(AFILA.cuanto, sr, si);
      const cambio = CENTROS.map((_, b) => {
        let antes = 1e-20;
        let ahora = 1e-20;
        for (let k = 0; k <= medio; k++) {
          if (hz[k]! < BANDAS[b]! || hz[k]! >= BANDAS[b + 1]!) continue;
          antes += Math.exp(2 * limitar(cr[k]!));
          ahora += Math.exp(2 * limitar(sr[k]!));
        }
        return 0.5 * Math.log(antes / ahora);
      });
      for (let k = 0; k <= medio; k++) {
        cr[k] = limitar(sr[k]!) + repartir(cambio, hz[k]!);
        ci[k] = si[k]!;
      }
    } else for (let k = 0; k <= medio; k++) cr[k] = limitar(cr[k]!);

    const desde = v * m.synth_hop - medio;
    analizar(tren, desde, ventana, re, im);
    analizar(aire, desde, ventana, ar, ai);
    for (let k = 0; k <= medio; k++) {
      const pulso = (pulsoEn(v - 1, k) + pulsoEn(v, k) + pulsoEn(v + 1, k)) / 3;
      const soplo = Math.sqrt(Math.max(1 - pulso ** 2, 0)) * sinRetumbar[k]!;
      const a = re[k]! * pulso + ar[k]! * soplo;
      const b = im[k]! * pulso + ai[k]! * soplo;
      const lugar = k / talla;
      const fuerza = Math.exp(entrePuntos(cr, lugar, medio));
      const giro = entrePuntos(ci, lugar, medio);
      const cos = fuerza * Math.cos(giro);
      const sen = fuerza * Math.sin(giro);
      re[k] = a * cos - b * sen;
      im[k] = a * sen + b * cos;
    }
  });
}

// Pasa de una ganancia por zona a una ganancia pareja: líneas rectas entre los centros.
function repartir(cambio: readonly number[], hz: number): number {
  const f = Math.min(Math.max(hz, CENTROS[0]!), CENTROS.at(-1)!);
  let b = 1;
  while (b < CENTROS.length - 1 && f > CENTROS[b]!) b++;
  const parte = (f - CENTROS[b - 1]!) / (CENTROS[b]! - CENTROS[b - 1]!);
  return cambio[b - 1]! * (1 - parte) + cambio[b]! * parte;
}

function filtrarSoplo({ medidas: m, cuadros, soplo: g, talla, azar }: Pedido): Numeros {
  const largo = m.noise_fft;
  const medio = largo / 2;
  const pasos = m.hop / m.noise_hop;
  const muestras = cuadros * m.hop;
  const ancho = m.noise_cep + pasos;
  const aire = azar(muestras, 0);
  const [cr, ci] = [new Float64Array(largo), new Float64Array(largo)];
  return porVentanas(muestras, largo, m.noise_hop, pasos * cuadros + 3, (v, ventana, re, im) => {
    const parte = Math.min(v, pasos * cuadros - 1);
    const aca = Math.floor(parte / pasos);
    cr.fill(0);
    ci.fill(0);
    for (let c = 0; c < m.noise_cep; c++) cr[c] = g[aca * ancho + c]! * escalon(c);
    cr[0]! += g[aca * ancho + m.noise_cep + (parte % pasos)]!;
    fourier(cr, ci);
    analizar(aire, v * m.noise_hop - medio, ventana, re, im);
    for (let k = 0; k <= medio; k++) {
      const lugar = k / talla;
      const fuerza = Math.exp(limitar(entrePuntos(cr, lugar, medio)));
      const giro = entrePuntos(ci, lugar, medio);
      const [a, b] = [re[k]!, im[k]!];
      re[k] = fuerza * (a * Math.cos(giro) - b * Math.sin(giro));
      im[k] = fuerza * (a * Math.sin(giro) + b * Math.cos(giro));
    }
  });
}

// Un pulso por cada vibración de las cuerdas vocales, sin tonos falsos.
function trenDePulsos(tono: Numeros, { hop, sample_rate: hz, harmonic_limit: limite }: Medidas): Numeros {
  const cuadros = tono.length;
  const sale = new Float32Array(cuadros * hop);
  const nudos = Float64Array.from({ length: cuadros + 1 }, (_, i) => Math.log(Math.max(tono[Math.min(i, cuadros - 1)]!, 1)));
  let vueltas = 0;
  for (let n = 0; n < sale.length; n++) {
    const abajo = Math.floor(n / hop);
    const parte = n / hop - abajo;
    const f = Math.exp(nudos[abajo]! * (1 - parte) + nudos[abajo + 1]! * parte);
    vueltas += f / hz;
    const angulo = (2 * Math.PI * vueltas) % (2 * Math.PI);
    const armonicos = Math.max((limite * hz) / f, 1);
    const enteros = Math.floor(armonicos);
    const debajo = 2 * Math.sin(angulo / 2);
    const centro = Math.abs(debajo) < 1e-7 ? enteros : Math.sin((enteros + 0.5) * angulo) / debajo - 0.5;
    sale[n] = (centro + (armonicos - enteros) * Math.cos((enteros + 1) * angulo)) * Math.sqrt(2 / armonicos);
  }
  return sale;
}

// Levanta un poco los agudos: nada hasta 2000 Hz y todo desde 5000.
function conBrillo(onda: Numeros, hz: number): Numeros {
  const largo = 1024;
  const toma = 129;
  const medio = toma >> 1;
  const re = new Float64Array(largo);
  const im = new Float64Array(largo);
  for (let k = 0; k < largo; k++) {
    const f = Math.max((Math.min(k, largo - k) * hz) / largo, 1);
    re[k] = 10 ** ((BRILLO * Math.min(Math.max(Math.log2(f / 2000) / Math.log2(2.5), 0), 1)) / 20);
  }
  fourier(re, im);
  const nucleo = Float64Array.from(
    { length: toma },
    (_, n) => (re[(n - medio + largo) % largo]! / largo) * (0.5 - 0.5 * Math.cos((2 * Math.PI * n) / (toma - 1))),
  );
  const sale = new Float32Array(onda.length);
  for (let n = 0; n < onda.length; n++) {
    let total = 0;
    for (let k = Math.max(0, n + medio - onda.length + 1); k < Math.min(toma, n + medio + 1); k++) total += nucleo[k]! * onda[n + medio - k]!;
    sale[n] = total;
  }
  return sale;
}
