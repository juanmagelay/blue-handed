import { beforeEach, describe, expect, it } from "vitest";
import { contar, partir, yaPreguntado } from "../src/interfaz/guion";
import { empezar, jugar } from "../src/reglas/partida";
import { lecturaSugerida, sugeridas as opcionesDe } from "../src/reglas/sugeridas";
import type { Final, IdFinal, Partida } from "../src/reglas/tipos";
import { hablarEn } from "../src/textos";
import * as en from "../src/textos/en";
import * as es from "../src/textos/es";
import type { Textos } from "../src/textos/tipos";
import { anchoDe, renglonesDe } from "./letra";

// El juego en inglés: que no quede nada en español y que los textos anden igual que los otros.

const IDS: IdFinal[] = ["A1", "A2", "B1", "B2", "C", "insulto", "no_explica", "riesgo"];
const NADA = { juli: null, bruno: null };

const finalesDe = ({ finales }: Textos) =>
  IDS.flatMap((id) =>
    (["duda", "acusa"] as const).flatMap((bruno) =>
      [{ testigo: true }, { testigo: false }, { testigo: false, sinExplicar: "no_se" as const }, { testigo: false, sinExplicar: "otra_cosa" as const }].map((caso) => {
        const final: Final = { id, bruno, ...caso, libretas: id === "insulto" ? { juli: "insulto_bruno", bruno: null } : NADA };
        return finales.contarFinal(final);
      }),
    ),
  );

// Todo lo que se puede leer, sin los nombres de las piezas.
function todoLoDe(textos: Textos): string[] {
  const juntar = (algo: unknown): string[] => (typeof algo === "string" ? [algo] : algo && typeof algo === "object" ? Object.values(algo).flatMap(juntar) : []);
  const { charla, cinematica, interfaz, sugeridas, finales } = textos;
  // Los finales traen de quién es cada texto y qué se ve, que son nombres del código.
  const contados = finalesDe(textos).flatMap(({ titulo, parrafos }) => [titulo, ...parrafos.flatMap(({ texto, seVe = "" }) => [texto, seVe])]);
  return [...juntar([charla, cinematica, interfaz, sugeridas, finales.notasDeJuli, finales.notasDeBruno]), interfaz.voz.quedo(""), ...contados].filter(Boolean);
}
const EN = todoLoDe(en);
const palabrasDe = (textos: string[]) => new Set(textos.join(" ").toLowerCase().match(/\p{L}+/gu));

beforeEach(() => hablarEn(en));

describe("los textos en inglés", () => {
  it("no tienen ninguna palabra en español", () => {
    expect(EN.length).toBeGreaterThan(200);
    // Los nombres, y las que se escriben igual en los dos.
    const IGUALES = ["a", "artificial", "autor", "bruno", "bruno's", "cloudflare", "gelay", "github", "https", "ia", "io", "juan", "juanmagelay", "juli", "manuel", "me", "no", "norma", "s", "sofi", "son", "ve"];
    const deLosDos = [...palabrasDe(EN)].filter((palabra) => palabrasDe(todoLoDe(es)).has(palabra));
    expect(deLosDos.filter((palabra) => !IGUALES.includes(palabra))).toEqual([]);
    expect(EN.join(" ")).not.toMatch(/[áéíóúüñ¿¡«»]/i);
  });

  it("no usan guiones largos ni medios, y las comillas son las del inglés", () => {
    for (const texto of EN) {
      expect(texto).not.toMatch(/[\u2013\u2014]/);
      expect(texto, texto).not.toMatch(/"/);
    }
  });

  it("dicen siempre Principal, y siempre acrylic paint o paint", () => {
    for (const texto of EN) expect(texto).not.toMatch(/\bprincipal\b|watercolou?r|tempera|headmistress/);
  });

  it("la letra del juego tiene todo lo que usan", () => {
    for (const texto of EN) expect(() => anchoDe(texto, 16), texto).not.toThrow();
  });

  it("lo que hay que leer para jugar es corto, y no dice quién fue", () => {
    const { textos } = en.charla.paraJugar;
    expect(textos.length).toBe(es.charla.paraJugar.textos.length);
    // En el celular más chico, cada uno entra en una página de tres renglones.
    for (const texto of textos) expect(renglonesDe(texto, 22, 320 - 2 * (10 + 7 + 10)), texto).toBeLessThanOrEqual(4);
    const todo = textos.join(" ");
    for (const parte of ["You are Juli", "work it out", "with both hands", "You stop the paint", "by the edges"]) expect(todo).toContain(parte);
    expect(todo).not.toMatch(/elbow|brush|Bruno (?:knock|spill|tip)/);
  });

  it("el texto de daño real dice a quién acudir, acá y en otro país", () => {
    const texto = en.finales.contarFinal({ id: "riesgo", bruno: "duda", testigo: false, libretas: NADA }).parrafos.map(({ texto }) => texto).join(" ");
    for (const parte of ["adult you trust", "1-800-422-4453", "988", "childhelplineinternational.org", "911"]) expect(texto).toContain(parte);
  });

  it("cada final cuenta lo mismo, con los mismos personajes, en los dos idiomas", () => {
    const forma = (textos: Textos) => finalesDe(textos).map(({ parrafos }) => parrafos.map(({ de, acto, seVe }) => [de, acto, Boolean(seVe)]));
    const [uno, otro] = [forma(en), forma(es)];
    // El de daño real tiene los teléfonos de cada país, así que no lleva la misma cantidad de renglones.
    const deJuego = uno.map((_, i) => i).filter((i) => IDS[Math.floor(i / 8)] !== "riesgo");
    expect(deJuego).toHaveLength(56);
    for (const i of deJuego) expect(uno[i]).toEqual(otro[i]);
  });
});

describe("las preguntas en inglés", () => {
  const deUna = (texto: string) => en.lengua.preguntasDe(texto).at(-1) ?? null;

  it("como no llevan signo al empezar, cada una es su oración entera", () => {
    expect(en.lengua.preguntasDe("Mm-hmm. So why are your hands blue?")).toEqual(["So why are your hands blue?"]);
    expect(en.lengua.preguntasDe("You said “I don't know.” Is that all?")).toEqual(["Is that all?"]);
    expect(en.lengua.preguntasDe("That's odd. Miss Carla heard you.")).toEqual([]);
    expect(yaPreguntado({ de: "norma", texto: "Good. What did you see?" })).toEqual({ de: "norma", texto: "What did you see?", yaDicha: true });
  });

  it("se puede terminar siempre con las sugeridas, y Norma nunca repite la misma pregunta seguida", () => {
    let partidas = 0;
    const seguir = (partida: Partida, anterior: string | null) => {
      for (const id of opcionesDe(partida)) {
        expect(en.sugeridas[id].juli).toBeTruthy();
        const turno = jugar(partida, lecturaSugerida(id));
        const lineas = contar(turno.sucesos, partida.bruno, en.sugeridas[id].norma ?? "", true);
        const preguntas = lineas.flatMap(({ de, texto }) => (de === "norma" ? (deUna(texto) ?? []) : []));
        expect([anterior, ...preguntas].filter((pregunta, i, todas) => i > 0 && pregunta === todas[i - 1])).toEqual([]);
        if (turno.partida.final) {
          partidas++;
          expect(en.finales.contarFinal(turno.partida.final).titulo).toMatch(/^You (?:win|lose)$/);
          continue;
        }
        expect(lineas.at(-1)!.de).toBe("norma");
        seguir(turno.partida, preguntas.at(-1) ?? null);
      }
    };
    for (const bruno of ["duda", "acusa"] as const) seguir(empezar(bruno), null);
    expect(partidas).toBeGreaterThan(500);
  });

  it("si después suena el timbre, lo que pregunte la IA no se dice", () => {
    const evade = lecturaSugerida("huellas_no_se");
    const { sucesos } = jugar(jugar(empezar("duda"), evade).partida, evade);
    const dichas = contar(sucesos, "duda", "That tells me nothing. What did you do with the paper?", false).filter(({ de }) => de === "norma");
    expect(dichas.map(({ texto }) => texto)).toEqual(["That tells me nothing.", en.charla.frasesDeNorma.ultima_pregunta]);
  });
});

describe("las páginas en inglés", () => {
  const cortas = (texto: string) => texto.length <= 40;

  it("no se cortan en Miss Carla, en las comillas ni en los puntos suspensivos", () => {
    expect(partir("She said “It was him. I saw it.” Then she left.", cortas)).toEqual(["She said “It was him. I saw it.”", "Then she left."]);
    expect(partir("Well... go on. Miss Carla is waiting for you.", cortas)).toEqual(["Well... go on.", "Miss Carla is waiting for you."]);
  });
});
