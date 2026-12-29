import { oraciones } from "../voz/oraciones";
import type { QuienHabla } from "../voz/personajes";
import { seOye, sePuedeOir } from "./audio";
import { tiempoDeHabla } from "./guion";
import { sinMovimiento } from "./proyector";
import type { Sonido } from "./sonido";
import { pedirVoz, sonarVoz, vozDe, type Sonando, type Voz } from "./voces";

// Dice un texto oración por oración y avisa hasta qué letra va, para escribirlo a la par.
// Una misma oración puede ocupar una página o tres: la voz no se entera. Sin voz, suenan sílabas al ritmo de lectura.

export interface Locucion {
  // Sigue con la próxima parte del texto. Si empieza otra oración, corta la anterior.
  decir(parte: string, mostrar: (letras: number) => void): Diciendo;
  cortar(): void;
}

export interface Diciendo {
  // Cuando está todo escrito. La voz puede seguir.
  escrita: Promise<void>;
  // Cuando se calló, o la cortaron.
  dicha: Promise<void>;
  // Escribe lo que falta, sin cortar la voz.
  completar(): void;
}

// Cada cuánto se oye una sílaba, en milisegundos.
const SILABA = 130;
// Cuánto se espera a una voz que se está armando antes de seguir sin ella.
const ESPERA = 1000;
// Lo que se calla entre una oración y la que sigue, en segundos.
const RESPIRO = 0.2;
// Si el reloj del sonido se queda atrás, algo lo frenó.
const TRABADA = 1200;

type Momento =
  | { es: "calla" }
  // Todavía no empezó. Si su voz está en camino, espera un poco.
  | { es: "empieza"; desde: number }
  | { es: "voz"; suena: Sonando; voz: Voz; real: number }
  // Al ritmo de lectura, desde qué letra y a partir de cuándo.
  | { es: "silabas"; letra: number; desde: number; sonaron: number };

export function crearLocucion(quien: QuienHabla, texto: string, sonido: Sonido, mover: (boca: boolean) => void): Locucion {
  let lugar = 0;
  const frases = oraciones(texto).map((oracion) => {
    const desde = lugar;
    lugar += oracion.length + 1;
    return { quien, oracion, desde, hasta: desde + oracion.length };
  });
  let actual = 0;
  let momento: Momento = { es: "calla" };
  // Hasta qué letra del texto entero se dijo.
  let va = 0;
  // La parte que se está leyendo: desde y hasta qué letra, y cuánto tarda cada una sin voz.
  let parte = { desde: 0, hasta: -1, ritmo: 1 };
  // Si pasaron la página antes que la voz, se escribe al ritmo de lectura hasta que la alcanza.
  let atrasada: number | null = null;
  let completa = false;
  let vuelta = 0;
  let antes = 0;
  let mostrar: (letras: number) => void = () => {};
  let alEscribir = () => {};
  let alCallar = () => {};

  const callar = () => {
    momento = { es: "calla" };
    mover(false);
    alCallar();
  };

  // Pasa a la oración que sigue, si empieza en esta parte.
  const seguirCon = (siguiente: Momento) => {
    actual++;
    const frase = frases[actual];
    if (frase && frase.desde < parte.hasta) momento = siguiente;
    else callar();
  };

  const empezar = (desde: number, ahora: number) => {
    const frase = frases[actual]!;
    const voz = seOye() ? vozDe(frase) : null;
    if (voz === "en camino" && ahora - desde < ESPERA) return mover(false);
    const lista = voz === "en camino" ? null : voz;
    const suena = lista && sonarVoz(lista);
    // Quien prefiere menos movimiento ya tiene el texto entero, así que no hay nada que acompañar con sílabas.
    if (!suena && completa) return callar();
    mover(true);
    momento = lista && suena
      ? { es: "voz", suena, voz: lista, real: 0 }
      : { es: "silabas", letra: Math.max(frase.desde, parte.desde), desde: ahora, sonaron: 0 };
  };

  const seguirLaVoz = (esta: Momento & { es: "voz" }, ahora: number) => {
    const { suena, voz } = esta;
    const frase = frases[actual]!;
    const [empieza, termina] = voz.habla;
    const segundos = suena.va();
    const dicho = Math.min(1, Math.max(0, (segundos - empieza) / Math.max(termina - empieza, 0.01)));
    va = Math.max(va, frase.desde + dicho * (frase.hasta - frase.desde));
    esta.real += Math.min(ahora - antes, 100);
    if (!sePuedeOir() || esta.real - segundos * 1000 > TRABADA) {
      suena.cortar();
      if (completa) callar();
      else momento = { es: "silabas", letra: Math.max(va, parte.desde), desde: ahora, sonaron: 0 };
      return;
    }
    if (segundos >= termina) mover(false);
    if (segundos >= voz.lista.duration + RESPIRO) seguirCon({ es: "empieza", desde: ahora });
  };

  const seguirConSilabas = (silabas: Momento & { es: "silabas" }, ahora: number) => {
    const pasaron = ahora - silabas.desde;
    va = Math.max(va, Math.min(silabas.letra + pasaron / parte.ritmo, parte.hasta));
    // En los espacios y los signos se calla.
    if (pasaron >= silabas.sonaron * SILABA && /\p{L}/u.test(texto[Math.ceil(va) - 1] ?? "")) {
      silabas.sonaron = Math.floor(pasaron / SILABA) + 1;
      sonido.sonar(`voz_${quien}`);
    }
    if (va >= parte.hasta) return callar();
    if (va < frases[actual]!.hasta) return;
    // La que sigue puede tener voz, aunque esta no.
    const sigue = frases[actual + 1];
    seguirCon(sigue && seOye() && vozDe(sigue) ? { es: "empieza", desde: ahora } : silabas);
  };

  const terminarDeEscribir = () => {
    completa = true;
    mostrar(parte.hasta - parte.desde);
    alEscribir();
  };
  const escribir = (ahora: number) => {
    const leidas = atrasada === null ? 0 : parte.desde + (ahora - atrasada) / parte.ritmo;
    const letras = Math.min(Math.ceil(Math.max(va, leidas)), parte.hasta) - parte.desde;
    if (letras >= parte.hasta - parte.desde) terminarDeEscribir();
    else mostrar(Math.max(0, letras));
  };

  const cuadro = (esta: number) => {
    if (esta !== vuelta) return;
    const ahora = performance.now();
    if (momento.es === "empieza") empezar(momento.desde, ahora);
    if (momento.es === "voz") seguirLaVoz(momento, ahora);
    else if (momento.es === "silabas") seguirConSilabas(momento, ahora);
    antes = ahora;
    if (!completa) escribir(ahora);
    if (momento.es !== "calla") requestAnimationFrame(() => cuadro(esta));
    else if (!completa) terminarDeEscribir();
  };

  return {
    decir(textoDeLaParte, alMostrar) {
      const ahora = performance.now();
      const desde = parte.hasta + 1;
      parte = { desde, hasta: desde + textoDeLaParte.length, ritmo: tiempoDeHabla(textoDeLaParte) / Math.max(textoDeLaParte.length, 1) };
      mostrar = alMostrar;
      completa = false;
      atrasada = null;
      alCallar();
      // En qué oración empieza esta parte, y si venía de antes.
      const esta = frases.findIndex(({ hasta }) => hasta > desde);
      const venia = esta >= 0 && frases[esta]!.desde < desde;
      if (venia && esta === actual && momento.es === "voz") {
        // La voz sigue de largo.
        if (va < desde) atrasada = ahora;
      } else {
        if (momento.es === "voz") momento.suena.cortar();
        if (venia && actual <= esta) {
          // No tenía voz: sigue donde quedó.
          actual = esta;
          momento = { es: "silabas", letra: desde, desde: ahora, sonaron: 0 };
        } else {
          // Si la voz ya terminó de decir lo que venía de antes, no se repite.
          actual = venia ? esta + 1 : esta;
          const frase = frases[actual];
          momento = frase && frase.desde < parte.hasta ? { es: "empieza", desde: ahora } : { es: "calla" };
        }
      }
      antes = ahora;
      const escrita = new Promise<void>((listo) => (alEscribir = listo));
      const dicha = new Promise<void>((listo) => (alCallar = listo));
      if (sinMovimiento()) {
        terminarDeEscribir();
        if (momento.es === "silabas") callar();
      }
      if (momento.es === "calla") callar();
      cuadro(++vuelta);
      return {
        escrita,
        dicha,
        completar() {
          if (completa) return;
          terminarDeEscribir();
          // Las sílabas acompañan a lo que se escribe: si ya está todo, se callan.
          if (momento.es === "silabas") callar();
        },
      };
    },
    cortar() {
      vuelta++;
      if (momento.es === "voz") momento.suena.cortar();
      if (momento.es !== "calla") callar();
    },
  };
}

// Manda a preparar lo que inventó la IA, así está listo cuando le toca.
export function prepararVoz(quien: QuienHabla, texto: string): void {
  if (seOye()) for (const oracion of oraciones(texto)) pedirVoz({ quien, oracion });
}

// Si alguien puede decir todo un texto ahora mismo.
export const puedeDecir = (quien: QuienHabla, texto: string) =>
  seOye() && oraciones(texto).every((oracion) => typeof (vozDe({ quien, oracion }) ?? "") === "object");
