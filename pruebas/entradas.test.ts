import { describe, expect, it } from "vitest";
import { entrar, ruidosAlEntrar, type Acto, type Capa, type Tira } from "../src/cinematica/entradas";
import type { Actitud, Final } from "../src/reglas/tipos";
import { contarFinal } from "../src/textos/es/finales";

// Quiénes quedan a la vista después de cada página del final. "aula" es la repetición.
function ver(id: Final["id"], bruno: Actitud, testigo = false): string[] {
  let estan: Tira[] = [];
  return contarFinal({ id, bruno, testigo, libretas: { juli: null, bruno: null } }).parrafos.flatMap(({ acto }) => {
    if (!acto) return [];
    if (acto === "repeticion") return ["aula"];
    estan = entrar(estan, acto).map(({ tira }) => tira);
    return [estan.filter((tira) => tira !== "puerta-abre").join(" ")];
  });
}

describe("quién entra en cada final", () => {
  it("A: Bruno solo, o Bruno acusando y después Sofi con la seño", () => {
    expect(ver("A1", "duda")).toEqual(["bruno-duda"]);
    expect(ver("A2", "acusa")).toEqual(["bruno-acusa", "carla-entra sofi-entra bruno-acusa", "aula"]);
  });

  it("B: si hubo un testigo inventado, la seño está ahí para aclararlo", () => {
    const entran = ["bruno-duda", "carla-entra sofi-entra bruno-duda", "aula"];
    expect(ver("B1", "duda")).toEqual(entran);
    expect(ver("B1", "duda", true)).toEqual([...entran, "carla-entra sofi-entra bruno-duda"]);
    expect(ver("B2", "acusa")).toEqual(["bruno-acusa"]);
    expect(ver("B2", "acusa", true)).toEqual(["bruno-acusa", "carla-entra bruno-acusa"]);
  });

  it("C: después de la repetición, Bruno entiende que fue él", () => {
    expect(ver("C", "duda")).toEqual(["sofi-entra", "aula", "sofi-entra bruno-codo"]);
    expect(ver("C", "acusa")).toEqual(["bruno-acusa", "sofi-entra bruno-acusa", "aula", "sofi-entra bruno-baja"]);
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
    const actos: Exclude<Acto, "repeticion">[] = [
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
