import { describe, expect, it } from "vitest";
import { contar, numero, signo } from "../src/interfaz/guion";
import { empezar, jugar } from "../src/reglas/partida";
import { lecturaSugerida } from "../src/reglas/sugeridas";
import { charla } from "../src/textos";

describe("signos", () => {
  it("muestra más signos cuanto más grande es el cambio", () => {
    expect([5, 20, 21, 40, 41, 100].map((v) => signo("norma", v).simbolo)).toEqual(["+", "+", "++", "++", "+++", "+++"]);
    expect([-5, -21, -41].map((v) => signo("bruno", v).simbolo)).toEqual(["−", "−−", "−−−"]);
    expect(signo("norma", 0).simbolo).toBe("=");
  });

  it("dice con palabras lo mismo que muestra", () => {
    expect(signo("norma", 10).descripcion).toBe("Norma confía más un poco");
    expect(signo("norma", -30).descripcion).toBe("Norma confía menos");
    expect(signo("bruno", 50).descripcion).toBe("Bruno se acerca mucho");
    expect(signo("bruno", 0).descripcion).toBe("Bruno sigue igual");
  });
});

describe("guion", () => {
  it("une la reacción de Norma con su pregunta siguiente", () => {
    const { partida, sucesos } = jugar(empezar("duda"), lecturaSugerida("inicio_manos_en_mi_hoja"));
    const lineas = contar(sucesos, partida.bruno, "Mirá vos.");
    const deNorma = lineas.filter((l) => l.de === "norma");
    expect(deNorma).toEqual([{ de: "norma", texto: `Mirá vos. ${charla.preguntas.manos}` }]);
  });

  it("acusar muestra los signos y la frase fija, sin reacción inventada", () => {
    const { partida, sucesos } = jugar(empezar("acusa"), lecturaSugerida("inicio_fue_bruno"));
    const lineas = contar(sucesos, partida.bruno, "");
    expect(lineas[0]?.de).toBe("signos");
    expect(lineas).toContainEqual({ de: "norma", texto: charla.frasesDeNorma.segura });
    expect(lineas.every((l) => l.de === "signos" || l.texto.trim() !== "")).toBe(true);
  });
});

it("los números llevan su signo", () => {
  expect([35, -60, 0].map(numero)).toEqual(["+35", "−60", "0"]);
});
