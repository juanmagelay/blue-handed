import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { abrir } from "../src/voz/archivo";
import { comprimir, descomprimir } from "../src/voz/compresor";
import { decirOracion } from "../src/voz/decir";
import { frasesFijas, type NombreDePaquete } from "../src/voz/fijas";
import { fonemas, SIMBOLOS } from "../src/voz/fonemas";
import maneras from "../src/voz/grabadas/maneras.json";
import { crearMotor } from "../src/voz/motor";
import { claveDe, oraciones } from "../src/voz/oraciones";
import { desempaquetar, HZ } from "../src/voz/paquete";
import { MANERAS } from "../src/voz/personajes";

const ruta = (nombre: string) => new URL(`../src/voz/grabadas/${nombre}`, import.meta.url);
const leer = (nombre: string) => {
  const datos = readFileSync(ruta(nombre));
  return datos.buffer.slice(datos.byteOffset, datos.byteOffset + datos.length) as ArrayBuffer;
};
const fuerza = (onda: Float32Array, desde = 0, hasta = onda.length) =>
  Math.sqrt(onda.slice(desde, hasta).reduce((suma, x) => suma + x * x, 0) / (hasta - desde));

const FALTA = "Corré `npm run voces` para volver a preparar los audios.";

describe("las frases que ya están escritas", () => {
  const fijas = frasesFijas();

  it.each(Object.keys(fijas) as NombreDePaquete[])("en %s, cada una tiene su audio y no sobra ninguno", (nombre) => {
    const { claves } = desempaquetar(leer(`${nombre}.paq`));
    const esperadas = fijas[nombre].map(({ quien, oracion }) => claveDe(quien, oracion));
    expect([...claves].sort(), FALTA).toEqual(esperadas.sort());
  });

  it("se prepararon con la manera de hablar que tiene hoy cada uno", () => {
    expect(maneras, FALTA).toEqual(MANERAS);
  });

  it("se oyen, no se pasan de fuerte y todas hablan parecido de fuerte", () => {
    for (const nombre of Object.keys(fijas) as NombreDePaquete[]) {
      const paquete = desempaquetar(leer(`${nombre}.paq`));
      for (const clave of paquete.claves) {
        const { onda, habla } = paquete.abrir(clave)!;
        expect(onda.every(Number.isFinite), clave).toBe(true);
        expect(onda.reduce((mayor, x) => Math.max(mayor, Math.abs(x)), 0), clave).toBeLessThan(1);
        const decibeles = 20 * Math.log10(fuerza(onda, Math.round(habla[0] * HZ), Math.round(habla[1] * HZ)));
        expect(decibeles, clave).toBeGreaterThan(-25);
        expect(decibeles, clave).toBeLessThan(-19);
        // Entre 6 y 20 letras por segundo: ni atropellada ni en cámara lenta.
        const letras = clave.split(": ")[1]!.replace(/[^\p{L}]/gu, "").length / (habla[1] - habla[0]);
        expect(letras, clave).toBeGreaterThan(5);
        expect(letras, clave).toBeLessThan(20);
      }
    }
  });

  it("pesan menos de 1,5 MB en total", () => {
    const bytes = [...Object.keys(fijas), "llanto"].reduce((suma, nombre) => suma + statSync(ruta(`${nombre}.paq`)).size, 0);
    expect(bytes).toBeLessThan(1.5 * 1024 * 1024);
  });
});

describe("la pronunciación", () => {
  const suena = (texto: string) =>
    fonemas(texto)
      .ids.slice(1, -1)
      .map((id) => SIMBOLOS[id])
      .join("")
      .replaceAll("<sp>", " ");

  it("es rioplatense", () => {
    expect(suena("Llamá a la vecina")).toBe("Sama a la besina");
    expect(suena("Yo lo hice")).toBe("So lo ise");
    expect(suena("guerra, Juli")).toBe("geRa,xuli");
  });

  it("lee los números con palabras", () => {
    expect(suena("25")).toBe(suena("veinticinco"));
    expect(suena("1342")).toBe(suena("mil trescientos cuarenta y dos"));
  });

  it("aguanta cualquier cosa que conteste la IA", () => {
    for (const texto of ["😀", "...", "Ok, 100% K.O. (sí)", "«»", "ñandú 123456"]) expect(() => fonemas(texto)).not.toThrow();
  });

  it("corta en oraciones sin perder nada", () => {
    for (const texto of ["Última pregunta. ¿Quién fue, Juli?", "«No sé» es poco para una mancha tan grande.", "¡Fue ella! ¡Me arruinó todo el trabajo!", "Bien... sigamos"]) {
      expect(oraciones(texto).join(" ")).toBe(texto);
    }
  });
});

describe("el compresor", () => {
  it("devuelve casi la misma onda", () => {
    const onda = Float32Array.from({ length: HZ }, (_, n) => {
      const t = n / HZ;
      return 0.3 * Math.sin(2 * Math.PI * 180 * t) * Math.sin(Math.PI * t) + 0.1 * Math.sin(2 * Math.PI * 2100 * t);
    });
    const vuelve = descomprimir(comprimir(onda), onda.length);
    const error = onda.map((x, n) => x - vuelve[n]!);
    expect(20 * Math.log10(fuerza(error) / fuerza(onda))).toBeLessThan(-15);
  });

  it("no se rompe con silencio, con golpes ni con ondas muy cortas", () => {
    const casos = [new Float32Array(5000), Float32Array.from({ length: 5000 }, (_, n) => (n === 2500 ? 1 : 0)), new Float32Array(1).fill(0.5), new Float32Array(0)];
    for (const onda of casos) {
      const vuelve = descomprimir(comprimir(onda), onda.length);
      expect(vuelve.length).toBe(onda.length);
      expect(vuelve.every(Number.isFinite)).toBe(true);
    }
  });
});

describe("la voz para lo que inventa la IA", () => {
  const { configuracion, tablas } = abrir(leer("rioplatense.voz"));
  const motor = crearMotor(configuracion, tablas);

  it("dice una oración nueva, siempre igual", () => {
    const [una, otra] = [1, 2].map(() => decirOracion(motor, "norma", "Contame de nuevo, Juli."));
    expect(una!.onda).toEqual(otra!.onda);
    expect(una!.onda.every(Number.isFinite)).toBe(true);
    const [empieza, termina] = una!.habla;
    expect(termina - empieza).toBeGreaterThan(0.8);
    expect(termina - empieza).toBeLessThan(3);
  });

  it("rechaza un archivo cortado o de otra cosa", () => {
    expect(() => abrir(leer("rioplatense.voz").slice(0, 200_000))).toThrow();
    expect(() => abrir(new ArrayBuffer(10))).toThrow();
    expect(() => desempaquetar(leer("rioplatense.voz"))).toThrow();
  });
});
