import { describe, expect, it } from "vitest";
import { boca, entrar, esEnElAula, ruidosAlEntrar, type Acto, type Capa, type EnElAula, type Tira } from "../src/cinematica/entradas";
import type { Actitud, Final } from "../src/reglas/tipos";
import { contarFinal } from "../src/textos/es/finales";

// Quiénes quedan a la vista en cada momento del final. En el aula, si es la repetición o la clase.
function ver(id: Final["id"], bruno: Actitud, testigo = false): string[] {
  let estan: Tira[] = [];
  const vistos = contarFinal({ id, bruno, testigo, libretas: { juli: null, bruno: null } }).parrafos.flatMap(({ acto }) => {
    if (!acto) return [];
    if (esEnElAula(acto)) return [acto];
    estan = entrar(estan, acto).map(({ tira }) => tira);
    return [estan.filter((tira) => tira !== "puerta-abre").join(" ")];
  });
  return vistos.filter((uno, i) => uno !== vistos[i - 1]);
}

describe("quién entra en cada final", () => {
  it("el que habla en la puerta está a la vista y mueve la boca", () => {
    const hablaron = new Set<string>();
    for (const id of ["A1", "A2", "B1", "B2", "C"] as const) {
      for (const bruno of ["duda", "acusa"] as const) {
        for (const testigo of [false, true]) {
          let estan: Tira[] = [];
          for (const { acto, de } of contarFinal({ id, bruno, testigo, libretas: { juli: null, bruno: null } }).parrafos) {
            if (!acto || esEnElAula(acto)) continue;
            estan = entrar(estan, acto).map(({ tira }) => tira);
            if (!de) continue;
            expect(estan.filter((tira) => boca(tira) === de)).toHaveLength(1);
            hablaron.add(de);
          }
        }
      }
    }
    expect([...hablaron].toSorted()).toEqual(["bruno", "seno", "sofi"]);
  });

  it("A: Bruno solo, o Bruno acusando y después Sofi con la seño", () => {
    expect(ver("A1", "duda")).toEqual(["bruno-duda"]);
    expect(ver("A2", "acusa")).toEqual(["bruno-acusa", "carla-entra sofi-entra bruno-acusa", "repeticion", "en_el_aula"]);
  });

  it("B: si hubo un testigo inventado, la seño está ahí para aclararlo", () => {
    const entran = ["bruno-duda", "carla-entra sofi-entra bruno-duda", "repeticion"];
    expect(ver("B1", "duda")).toEqual([...entran, "en_el_aula"]);
    expect(ver("B1", "duda", true)).toEqual([...entran, "carla-entra sofi-entra bruno-duda", "en_el_aula"]);
    expect(ver("B2", "acusa")).toEqual(["bruno-acusa"]);
    expect(ver("B2", "acusa", true)).toEqual(["bruno-acusa", "carla-entra bruno-acusa"]);
  });

  it("C: después de la repetición, Bruno entiende que fue él", () => {
    expect(ver("C", "duda")).toEqual(["sofi-entra", "repeticion", "sofi-entra bruno-codo"]);
    expect(ver("C", "acusa")).toEqual(["bruno-acusa", "sofi-entra bruno-acusa", "repeticion", "sofi-entra bruno-baja"]);
  });

  it("si Norma corta la charla, no entra nadie", () => {
    for (const id of ["insulto", "no_explica", "riesgo"] as const) expect(ver(id, "acusa")).toEqual([]);
  });
});

describe("cómo entran", () => {
  const cuando = (capas: Capa[], tira: Tira) => capas.find((capa) => capa.tira === tira)?.empieza;

  it("la puerta se abre una sola vez, antes de que pase el primero", () => {
    const primero = entrar([], "bruno_no_sabe");
    expect(cuando(primero, "puerta-abre")).toBe(0);
    expect(cuando(primero, "bruno-duda")).toBeGreaterThan(0);
    const despues = entrar(
      primero.map(({ tira }) => tira),
      "sofi_y_la_seno",
    );
    expect(cuando(despues, "puerta-abre")).toBeNull();
  });

  it("se oye la puerta una vez, y los pasos de quien llega", () => {
    const suena = (capas: Capa[]) => ruidosAlEntrar(capas).map(({ ruido }) => ruido);
    const primero = entrar([], "bruno_no_sabe");
    expect(suena(primero)).toEqual(["puerta", "paso", "paso", "paso", "paso"]);
    const siguen = primero.map(({ tira }) => tira);
    expect(suena(entrar(siguen, "sofi"))).toEqual(["paso", "paso", "paso", "paso"]);
    expect(suena(entrar(siguen, "bruno_se_mira_el_codo"))).toEqual([]);
  });

  it("los que ya estaban no se vuelven a mover", () => {
    const capas = entrar(["puerta-abre", "bruno-acusa"], "sofi_y_la_seno");
    expect(cuando(capas, "bruno-acusa")).toBeNull();
    expect(cuando(capas, "sofi-entra")).toBe(0);
    expect(cuando(capas, "carla-entra")).toBeGreaterThan(0);
  });

  it("nadie aparece dos veces", () => {
    const actos: Exclude<Acto, EnElAula>[] = [
      "bruno_no_sabe",
      "bruno_acusa",
      "sofi",
      "sofi_y_la_seno",
      "la_seno",
      "bruno_se_mira_el_codo",
      "bruno_baja_la_mano",
    ];
    let estan: Tira[] = [];
    for (const acto of [...actos, ...actos.toReversed()]) {
      estan = entrar(estan, acto).map(({ tira }) => tira);
      const quienes = estan.map((tira) => tira.split("-")[0]);
      expect(new Set(quienes).size).toBe(quienes.length);
    }
  });
});
