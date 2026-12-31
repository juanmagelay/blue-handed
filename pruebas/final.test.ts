import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Caja } from "../src/interfaz/caja";
import type { Escena } from "../src/interfaz/escena";
import { contarElFinal } from "../src/interfaz/final";
import type { Indicadores } from "../src/interfaz/indicadores";
import { empezar, jugar } from "../src/reglas/partida";
import { lecturaSugerida } from "../src/reglas/sugeridas";
import { LECTURA_VACIA, type Partida } from "../src/reglas/tipos";
import { hablarEn } from "../src/textos";
import { TEXTOS } from "../src/textos/todos";
import { aPuntos, estilo, TAMANOS } from "./estilos";
import { anchoDe } from "./letra";
import { pagina } from "./pantalla-de-mentira";

// Después del final se puede volver a jugar o ir a la primera pantalla, donde están la cinemática y el idioma.

beforeEach(() => {
  hablarEn(TEXTOS.es);
  vi.stubGlobal("document", pagina);
});

const terminada = (...lecturas: Parameters<typeof jugar>[1][]): Partida => lecturas.reduce((partida, lectura) => jugar(partida, lectura).partida, empezar("duda"));

async function terminar(partida: Partida, toca: "boton" | "otro") {
  const ofrecer = vi.fn<Caja["ofrecer"]>(async () => toca);
  const enfocar = vi.fn();
  const vuelve = await contarElFinal(
    { ofrecer, leer: async () => {} } as unknown as Caja,
    { elemento: { querySelector: () => ({ focus: enfocar }) }, ir: vi.fn(), reaccionar: vi.fn(), terminar: vi.fn() } as unknown as Escena,
    { esconder: vi.fn(), mover: vi.fn(), terminar: vi.fn() } as unknown as Indicadores,
    partida,
  );
  expect(enfocar).toHaveBeenCalledOnce();
  return { vuelve, botones: ofrecer.mock.calls[0]![0] };
}

describe("los botones del final", () => {
  const perdida = terminada(lecturaSugerida("inicio_fue_bruno"), lecturaSugerida("confirmar_si"));

  it("son dos, y cada uno lleva a su lugar", async () => {
    const { denuevo, menu } = TEXTOS.es.interfaz.final;
    expect(await terminar(perdida, "boton")).toEqual({ vuelve: false, botones: { boton: denuevo, otro: menu } });
    expect((await terminar(perdida, "otro")).vuelve).toBe(true);
    expect([denuevo, menu]).toEqual(["Volver a jugar", "Ir al menú"]);
  });

  it("cuando el juego se detuvo hay uno solo, que lleva al inicio", async () => {
    const detenida = terminada({ ...LECTURA_VACIA, alerta: "riesgo" });
    expect(await terminar(detenida, "boton")).toEqual({ vuelve: true, botones: { boton: TEXTOS.es.interfaz.final.alInicio } });
  });

  it("entran en el mismo renglón en todas las pantallas", () => {
    for (const [ancho, alto] of TAMANOS) {
      const p = { ancho, alto, letra: 16, puntos: 1 };
      const raiz = estilo(p, ":root");
      const { padding, "padding-inline": costado = padding!.split(" ")[1]! } = estilo(p, ".principal", ".solo .principal");
      for (const { interfaz } of Object.values(TEXTOS)) {
        const anchos = [interfaz.final.denuevo, interfaz.final.menu].map((texto) => anchoDe(texto, aPuntos(raiz["--letra"]!, p)) + 2 * (parseFloat(costado) + 2));
        expect(anchos[0]! + anchos[1]! + parseFloat(estilo(p, ".solo").gap!), `${ancho}`).toBeLessThanOrEqual(ancho - 2 * aPuntos(raiz["--margen"]!, p));
      }
    }
  });
});
