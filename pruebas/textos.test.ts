import { describe, expect, it } from "vitest";
import type { Final } from "../src/reglas/tipos";
import * as charla from "../src/textos/es/charla";
import * as cinematica from "../src/textos/es/cinematica";
import { contarFinal, notasDeBruno, notasDeJuli } from "../src/textos/es/finales";
import * as interfaz from "../src/textos/es/interfaz";
import { sugeridas } from "../src/textos/es/sugeridas";

const final = (cambios: Partial<Final>): Final => ({
  id: "B1",
  bruno: "duda",
  testigo: false,
  libretas: { juli: null, bruno: null },
  ...cambios,
});

const contado = (cambios: Partial<Final>) =>
  contarFinal(final(cambios))
    .parrafos.map(({ texto }) => texto)
    .join(" ");

describe("textos en español", () => {
  it("la seño aclara solo si hubo un testigo inventado", () => {
    for (const id of ["B1", "B2"] as const) {
      expect(contado({ id })).not.toContain("nadie habló con nadie");
      expect(contado({ id, testigo: true })).toContain("nadie habló con nadie");
    }
  });

  it("si Juli no explicó nada, nadie la pone de ejemplo", () => {
    expect(contado({ id: "A2", bruno: "acusa" })).toContain("Es un ejemplo para todos.");
    const corto = contarFinal(final({ id: "A2", bruno: "acusa", sinExplicar: "no_se" }));
    expect(corto.titulo).toBe("Ganaste");
    expect(corto.parrafos.at(-1)).toMatchObject({ de: "norma", texto: "No sé, no sé, y más no sé. Acá están sus libretas." });
    const otro = contarFinal(final({ id: "A2", bruno: "acusa", sinExplicar: "otra_cosa" }));
    expect(otro.parrafos.at(-1)!.texto).toBe("Norma les devuelve las dos libretas, cerradas.");
    for (const { parrafos } of [corto, otro]) {
      expect(parrafos.map(({ texto }) => texto).join(" ")).not.toMatch(/ejemplo|aula|aplauden/);
    }
  });

  it("el final C cambia según la actitud de Bruno", () => {
    expect(contado({ id: "C", bruno: "duda" })).toContain("se mira el codo");
    expect(contado({ id: "C", bruno: "acusa" })).toContain("baja la mano");
  });

  it("el texto de daño real dice a quién acudir", () => {
    const texto = contado({ id: "riesgo" });
    for (const parte of ["adulto de confianza", "Línea 102", "911"]) expect(texto).toContain(parte);
  });

  it("a quien saltea la cinemática le alcanza para jugar, y no le dice quién fue", () => {
    const { textos } = charla.paraJugar;
    expect(textos.length).toBeLessThanOrEqual(6);
    for (const texto of textos) expect(texto.length).toBeLessThanOrEqual(70);
    const todo = textos.join(" ");
    // Lo que Juli puede contarle a Norma.
    for (const parte of ["Vos sos Juli", "se arreglan", "con las dos manos", "Lo frenás", "por los bordes"]) expect(todo).toContain(parte);
    expect(todo).not.toMatch(/codo|roz[oó]|Bruno (?:lo )?(?:volc|tir)/);
  });

  it("dice siempre Directora, y casi siempre acrílico", () => {
    const ids = ["A1", "A2", "B1", "B2", "C", "insulto", "no_explica"] as const;
    const todo = JSON.stringify([charla, cinematica, interfaz, sugeridas, notasDeJuli, notasDeBruno, ids.map((id) => contarFinal(final({ id, testigo: true })))]);
    expect(todo).not.toMatch(/\bdirectora\b|acuarela|témpera/);
    expect(todo.match(/pintura/g) ?? []).toHaveLength(1);
  });

  it("no usa guiones largos ni medios", () => {
    const ids = ["A1", "A2", "B1", "B2", "C", "insulto", "no_explica", "riesgo"] as const;
    const finales = ids.map((id) => contarFinal(final({ id, testigo: true })));
    expect(JSON.stringify([charla, sugeridas, notasDeJuli, notasDeBruno, finales])).not.toMatch(/[\u2013\u2014]/);
  });
});
