import { readFileSync, statSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { abrir } from "../src/voz/archivo";
import { prepararHabla } from "../src/voz/decir";
import { habla } from "../src/voz/en/habla";
import { SIMBOLOS } from "../src/voz/en/sonidos";
import { habla as rioplatense } from "../src/voz/es/habla";
import { frasesFijas, type NombreDePaquete } from "../src/voz/fijas";
import maneras from "../src/voz/grabadas/en/maneras.json";
import { claveDe, oraciones } from "../src/voz/oraciones";
import { desempaquetar, HZ } from "../src/voz/paquete";
import { hablarEn } from "../src/textos";
import * as en from "../src/textos/en";

// Las voces en inglés.

const ruta = (nombre: string) => new URL(`../src/voz/grabadas/en/${nombre}`, import.meta.url);
const leer = (nombre: string) => {
  const datos = readFileSync(ruta(nombre));
  return datos.buffer.slice(datos.byteOffset, datos.byteOffset + datos.length) as ArrayBuffer;
};
const FALTA = "Corré `npm run voces` para volver a preparar los audios.";
const PAQUETES: NombreDePaquete[] = ["pasillo", "despacho", "final"];

beforeEach(() => hablarEn(en));

describe("las frases que ya están escritas", () => {
  it.each(PAQUETES)("en %s, cada una tiene su audio y no sobra ninguno", (nombre) => {
    const { claves } = desempaquetar(leer(`${nombre}.paq`));
    expect([...claves].sort(), FALTA).toEqual(frasesFijas()[nombre].map(({ quien, oracion }) => claveDe(quien, oracion)).sort());
  });

  it("se prepararon con la manera de hablar que tiene hoy cada uno, y hablan los mismos cinco", () => {
    expect(maneras, FALTA).toEqual(habla.maneras);
    expect(Object.keys(habla.maneras).sort()).toEqual(Object.keys(rioplatense.maneras).sort());
    const hablan = new Set(PAQUETES.flatMap((nombre) => frasesFijas()[nombre].map(({ quien }) => quien)));
    expect([...hablan].sort()).toEqual(["bruno", "juli", "norma", "seno", "sofi"]);
  });

  it("se oyen, no se pasan de fuerte y todas hablan parecido de fuerte", () => {
    for (const nombre of PAQUETES) {
      const paquete = desempaquetar(leer(`${nombre}.paq`));
      for (const clave of paquete.claves) {
        const { onda, habla: [desde, hasta] } = paquete.abrir(clave)!;
        expect(onda.every(Number.isFinite), clave).toBe(true);
        expect(onda.reduce((mayor, x) => Math.max(mayor, Math.abs(x)), 0), clave).toBeLessThan(1);
        const dicho = onda.slice(Math.round(desde * HZ), Math.round(hasta * HZ));
        const decibeles = 10 * Math.log10(dicho.reduce((suma, x) => suma + x * x, 0) / dicho.length);
        expect(decibeles, clave).toBeGreaterThan(-25);
        expect(decibeles, clave).toBeLessThan(-19);
        // Ni atropellada ni en cámara lenta. "No." son dos letras.
        const letras = clave.split(": ")[1]!.replace(/[^\p{L}]/gu, "").length / (hasta - desde);
        expect(letras, clave).toBeGreaterThan(4);
        expect(letras, clave).toBeLessThan(20);
      }
    }
  });

  it("pesan menos de 1,5 MB, y la voz de Norma con sus palabras, menos de 6,5", () => {
    const pesa = (...nombres: string[]) => nombres.reduce((suma, nombre) => suma + statSync(ruta(nombre)).size, 0) / 1024 / 1024;
    expect(pesa("pasillo.paq", "despacho.paq", "final.paq")).toBeLessThan(1.5);
    expect(pesa("estadounidense.voz", "palabras.dic")).toBeLessThan(6.5);
  });
});

describe("la pronunciación", async () => {
  const pronunciar = await habla.pronunciar(abrir(leer("estadounidense.voz")).tablas, leer("palabras.dic"));
  const suena = (texto: string) => pronunciar(texto).ids.slice(1, -1).map((id) => SIMBOLOS[id]).join(" ").replaceAll("<sp>", "|");

  it("las letras no alcanzan: cada palabra suena como en el diccionario", () => {
    const [though, through, tough] = ["though", "through", "tough"].map(suena);
    expect(new Set([though, through, tough]).size).toBe(3);
    expect(suena("two")).toBe(suena("too"));
    expect(suena("whole")).toBe(suena("hole"));
  });

  it("lee los números con palabras", () => {
    expect(suena("25")).toBe(suena("twenty five"));
    expect(suena("342")).toBe(suena("three hundred forty two"));
  });

  it("dice algo de cualquier palabra, aunque no exista", () => {
    for (const texto of ["zorbifying", "Kowalczyk", "unspillable"]) expect(pronunciar(texto).ids.length, texto).toBeGreaterThan(5);
  });

  it("aguanta cualquier cosa que conteste la IA", () => {
    for (const texto of ["😀", "...", "Ok, 100% K.O. (yes)", "“”", "ñandú 123456", "", "'", "a-b-c"]) expect(() => pronunciar(texto), texto).not.toThrow();
  });

  it("corta en oraciones sin perder nada", () => {
    for (const texto of ["Last question. Who was it, Juli?", "“I don't know” is not much for such a big stain.", "It was her! She ruined my whole project!", "Well... go on."]) {
      expect(oraciones(texto).join(" ")).toBe(texto);
    }
  });
});

describe("la voz para lo que inventa la IA", async () => {
  const decir = await prepararHabla(habla, [leer("estadounidense.voz"), leer("palabras.dic")]);

  it("dice una oración nueva, siempre igual", () => {
    const [una, otra] = [1, 2].map(() => decir("norma", "Tell me that again, Juli."));
    expect(una!.onda).toEqual(otra!.onda);
    expect(una!.onda.every(Number.isFinite)).toBe(true);
    const [empieza, termina] = una!.habla;
    expect(termina - empieza).toBeGreaterThan(0.8);
    expect(termina - empieza).toBeLessThan(3);
  });
});
