import { describe, expect, it } from "vitest";
import type { Final } from "../src/reglas/tipos";
import * as charla from "../src/textos/es/charla";
import { contarFinal, notasDeBruno, notasDeJuli } from "../src/textos/es/finales";
import { sugeridas } from "../src/textos/es/sugeridas";

const final = (cambios: Partial<Final>): Final => ({
  id: "B1",
  bruno: "duda",
  testigo: false,
  libretas: { juli: null, bruno: null },
  ...cambios,
});

describe("textos en español", () => {
  it("la seño aclara solo si hubo un testigo inventado", () => {
    for (const id of ["B1", "B2"] as const) {
      expect(contarFinal(final({ id })).parrafos.join(" ")).not.toContain("nadie habló con nadie");
      expect(contarFinal(final({ id, testigo: true })).parrafos.join(" ")).toContain("nadie habló con nadie");
    }
  });

  it("el final C cambia según la actitud de Bruno", () => {
    expect(contarFinal(final({ id: "C", bruno: "duda" })).parrafos.join(" ")).toContain("se mira el codo");
    expect(contarFinal(final({ id: "C", bruno: "acusa" })).parrafos.join(" ")).toContain("baja la mano");
  });

  it("el texto de daño real dice a quién acudir", () => {
    const texto = contarFinal(final({ id: "riesgo" })).parrafos.join(" ");
    for (const parte of ["adulto de confianza", "Línea 102", "911"]) expect(texto).toContain(parte);
  });

  it("no usa guiones largos ni medios", () => {
    const ids = ["A1", "A2", "B1", "B2", "C", "insulto", "no_explica", "riesgo"] as const;
    const finales = ids.map((id) => contarFinal(final({ id, testigo: true })));
    expect(JSON.stringify([charla, sugeridas, notasDeJuli, notasDeBruno, finales])).not.toMatch(/[\u2013\u2014]/);
  });
});
