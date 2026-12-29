import { describe, expect, it } from "vitest";
import { empezar, jugar, temasPendientes } from "../src/reglas/partida";
import { lecturaSugerida, sugeridas, type IdSugerida } from "../src/reglas/sugeridas";
import { LECTURA_VACIA, type Actitud, type Lectura, type Partida, type Suceso } from "../src/reglas/tipos";

const CULPA: Partial<Lectura> = { sobreBruno: "lo_culpa" };
const NO_VIO: Partial<Lectura> = { sobreBruno: "lo_cuida" };
const EVADE: Partial<Lectura> = { evade: true };
const FUI_YO: Partial<Lectura> = { seCulpa: true };
const NIEGA: Partial<Lectura> = { niegaDiscusion: true };
const CONTESTA: Partial<Lectura> = {};
const NO_SE: Partial<Lectura> = { evade: true, noSabe: true };

function correr(bruno: Actitud, ...lecturas: Partial<Lectura>[]) {
  let partida = empezar(bruno);
  let sucesos: Suceso[] = [];
  for (const lectura of lecturas) ({ partida, sucesos } = jugar(partida, { ...LECTURA_VACIA, ...lectura }));
  return { partida, sucesos };
}

// Cinco respuestas que no suman ni restan, hasta que suena el timbre.
const HASTA_EL_TIMBRE = Array<Partial<Lectura>>(5).fill(CONTESTA);

describe("puntos", () => {
  it("cada pista cuenta una sola vez", () => {
    const { partida } = correr("duda", { pistas: ["huellas"] }, { pistas: ["huellas"] });
    expect([partida.confianza, partida.amistad]).toEqual([10, 0]);
  });

  it("evadir cuesta cada vez más, y contestar corta la racha", () => {
    expect(correr("duda", EVADE, EVADE).partida.confianza).toBe(-50);
    expect(correr("duda", EVADE, CONTESTA, EVADE).partida.confianza).toBe(-40);
  });

  it("las mentiras restan cada vez que se dicen", () => {
    expect(correr("duda", { pistas: ["huellas"] }, FUI_YO, FUI_YO).partida.confianza).toBe(-30);
    expect(correr("duda", { pistas: ["huellas"] }, NIEGA, NIEGA).partida.confianza).toBe(-70);
  });

  it("no pasa de 100 ni baja de -100", () => {
    const todo = correr("duda", { pistas: ["ocupada", "manos", "huellas", "pelea"], ...NO_VIO }).partida;
    expect([todo.confianza, todo.amistad]).toEqual([90, 80]);
    expect(correr("acusa", CULPA, NO_VIO, CONTESTA).partida.amistad).toBe(-70);
  });
});

describe("charla", () => {
  it("no pregunta lo que Juli ya explicó", () => {
    const { partida, sucesos } = correr("duda", { pistas: ["manos", "huellas"] });
    expect(sucesos).toContainEqual({ tipo: "reaccion", pregunta: "pelea" });
    expect(temasPendientes(partida)).toEqual(["frasco"]);
  });

  it("dura cinco respuestas, y menos si explica todo junto", () => {
    expect(correr("duda", ...HASTA_EL_TIMBRE.slice(1)).partida.fase).toBe("charla");
    expect(correr("duda", ...HASTA_EL_TIMBRE).partida.fase).toBe("ultima");
    expect(correr("duda", { pistas: ["manos", "huellas", "pelea"], ...NO_VIO }).partida.fase).toBe("ultima");
  });

  it("la lapicera se destapa en -50 y se tapa en 0", () => {
    const { sucesos } = correr("duda", EVADE, EVADE);
    expect(sucesos).toContainEqual({ tipo: "escena", escena: "destapa" });
    const despues = correr("duda", NIEGA, { pistas: ["ocupada", "huellas"] });
    expect(despues.sucesos).toContainEqual({ tipo: "escena", escena: "tapa" });
  });

  it("no modifica la partida anterior", () => {
    const antes = empezar("duda");
    const copia = structuredClone(antes);
    jugar(antes, { ...LECTURA_VACIA, pistas: ["manos"] });
    expect(antes).toEqual(copia);
  });

  it("después del final no pasa nada más", () => {
    const { partida } = correr("duda", CULPA, CULPA);
    expect(jugar(partida, LECTURA_VACIA)).toEqual({ partida, sucesos: [] });
  });
});

describe("última oportunidad", () => {
  const AL_LIMITE = [NIEGA, NIEGA];

  it("llega una sola vez, antes de perder", () => {
    const { partida, sucesos } = correr("duda", ...AL_LIMITE);
    expect(partida.oportunidad).toBe("abierta");
    expect(sucesos.at(-1)).toEqual({ tipo: "norma", frase: "ultima_oportunidad" });
    expect(correr("duda", ...AL_LIMITE, EVADE).partida.final?.id).toBe("no_explica");
  });

  it("si contesta, hay dos preguntas más antes del timbre", () => {
    const tarde = [CONTESTA, CONTESTA, CONTESTA, ...AL_LIMITE];
    expect(correr("duda", ...tarde, CONTESTA, CONTESTA).partida.fase).toBe("charla");
    expect(correr("duda", ...tarde, CONTESTA, CONTESTA, CONTESTA).partida.fase).toBe("ultima");
  });

  it("fui yo no es no explicar: Norma vuelve a preguntar", () => {
    for (const antes of [[NIEGA, FUI_YO], AL_LIMITE]) {
      const { partida, sucesos } = correr("duda", ...antes, FUI_YO);
      expect(partida.fase).toBe("charla");
      expect(sucesos).toContainEqual({ tipo: "norma", frase: "entonces_quien" });
    }
  });

  it("repetir fui yo no alarga la charla para siempre", () => {
    const { partida } = correr("duda", ...AL_LIMITE, ...Array<Partial<Lectura>>(6).fill(FUI_YO));
    expect(partida.final?.id).toBe("C");
  });

  it("nunca acorta la charla", () => {
    expect(correr("duda", NIEGA, NIEGA).partida.limite).toBe(6);
  });
});

describe("tres respuestas seguidas sin explicar nada", () => {
  it("no sé resta siempre, también cuando le preguntan cómo se cayó el acrílico", () => {
    const antes = correr("duda", CONTESTA, CONTESTA, CONTESTA, CONTESTA).partida;
    expect(antes.tema).toBe("frasco");
    expect(jugar(antes, { ...LECTURA_VACIA, ...NO_SE }).partida.confianza).toBe(antes.confianza - 10);
  });

  it.each([[NO_SE, NO_SE], [EVADE, EVADE], [EVADE, NO_SE]])("con la segunda suena el timbre y Norma hace la última pregunta", (una, otra) => {
    expect(correr("duda", una).partida.fase).toBe("charla");
    const { partida, sucesos } = correr("duda", una, otra);
    expect([partida.fase, partida.confianza]).toEqual(["ultima", -50]);
    expect(sucesos).toContainEqual({ tipo: "reaccion", pregunta: null });
    expect(sucesos.slice(-2)).toEqual([
      { tipo: "escena", escena: "timbre" },
      { tipo: "norma", frase: "ultima_pregunta" },
    ]);
  });

  it.each([
    ["no_se", [NO_SE, NO_SE, NO_SE]],
    ["otra_cosa", [EVADE, EVADE, EVADE]],
    ["otra_cosa", [NO_SE, EVADE, NO_SE]],
  ] as const)("con la tercera, si Bruno la acusa, entra Sofi, aclara y Norma le vuelve a creer (%s)", (sinExplicar, dichas) => {
    const { partida, sucesos } = correr("acusa", ...dichas);
    expect(sucesos).toContainEqual({ tipo: "norma", frase: "que_pase_bruno" });
    expect(partida).toMatchObject({ confianza: 100, final: { id: "A2", sinExplicar, libretas: { juli: null, bruno: null } } });
    // Con dos, o con una explicación en el medio, es el final de siempre.
    expect(correr("acusa", NO_SE, NO_SE, NO_VIO).partida.final).not.toHaveProperty("sinExplicar");
  });

  it.each([NO_SE, EVADE])("con la tercera, si Bruno no sabe, nadie lo aclara y citan a los padres", (dicha) => {
    const { partida, sucesos } = correr("duda", dicha, dicha, dicha);
    expect(sucesos).toContainEqual({ tipo: "norma", frase: "se_termino" });
    expect(partida).toMatchObject({ confianza: -100, final: { id: "no_explica", libretas: { juli: "no_explico" } } });
    // Aunque antes haya explicado mucho.
    expect(correr("duda", { pistas: ["ocupada", "manos"] }, dicha, dicha, dicha).partida.final?.id).toBe("no_explica");
  });

  it("contestar corta la cuenta", () => {
    expect(correr("duda", EVADE, CONTESTA, EVADE).partida).toMatchObject({ fase: "charla", sinExplicar: 1 });
    expect(correr("duda", NO_SE, CONTESTA, NO_SE, NO_SE, NO_VIO).partida.final?.id).toBe("A1");
    expect(correr("duda", ...HASTA_EL_TIMBRE, NO_SE).partida.final?.id).toBe("A1");
  });

  it("el segundo pasa a la última pregunta aunque la confianza llegue al límite", () => {
    // El primero abre la última oportunidad. El segundo la gasta, pero no termina la charla.
    const antes = [NIEGA, FUI_YO, FUI_YO, NO_SE];
    const abierta = correr("duda", ...antes);
    expect(abierta.sucesos.at(-1)).toEqual({ tipo: "norma", frase: "ultima_oportunidad" });
    const { partida, sucesos } = correr("duda", ...antes, NO_SE);
    expect(partida).toMatchObject({ fase: "ultima", confianza: -90, oportunidad: "usada" });
    expect(sucesos).toContainEqual({ tipo: "escena", escena: "saca_mano" });
    // O llega al límite justo con el segundo.
    expect(correr("duda", NIEGA, NO_SE, NO_SE, NO_VIO).partida.final?.id).toBe("A1");
    expect(correr("duda", NIEGA, FUI_YO, EVADE, EVADE).partida).toMatchObject({ fase: "ultima", confianza: -90 });
  });

  it("si le preguntan si está segura, es echarse atrás, y resta igual", () => {
    const { partida } = correr("duda", CULPA, NO_SE);
    expect(partida).toMatchObject({ fase: "charla", confianza: 0, confirmando: false, acusaciones: 1 });
    expect(correr("duda", ...HASTA_EL_TIMBRE, CULPA, NO_SE).partida.final?.id).toBe("A1");
  });
});

describe("finales", () => {
  const final = (bruno: Actitud, ...ultimas: Partial<Lectura>[]) =>
    correr(bruno, ...HASTA_EL_TIMBRE, ...ultimas).partida.final;

  it.each([
    ["duda", [NO_VIO], "A1"],
    ["acusa", [NO_VIO], "A2"],
    ["duda", [EVADE], "A1"],
    ["duda", [CULPA, CULPA], "B1"],
    ["acusa", [CULPA, CULPA], "B2"],
    ["duda", [CULPA, EVADE], "B1"],
    ["acusa", [CULPA, NO_VIO], "A2"],
    ["duda", [FUI_YO, FUI_YO], "C"],
    ["acusa", [FUI_YO, EVADE], "C"],
    ["acusa", [FUI_YO, NO_VIO], "A2"],
  ] as const)("Bruno %s, %j: %s", (bruno, ultimas, id) => {
    expect(final(bruno, ...ultimas)?.id).toBe(id);
  });

  it("dos acusaciones terminan la charla en cualquier momento", () => {
    expect(correr("duda", CULPA, NO_VIO, CONTESTA, CULPA).partida.final?.id).toBe("B1");
  });

  it("decir la verdad gana lo mismo aunque Bruno no perdone", () => {
    const { partida } = correr("acusa", ...HASTA_EL_TIMBRE, NO_VIO);
    expect([partida.confianza, partida.amistad]).toEqual([100, 0]);
    expect(partida.final?.libretas).toEqual({ juli: null, bruno: null });
  });

  it("inventar un testigo cambia la nota", () => {
    expect(correr("duda", { ...CULPA, testigo: true }, CULPA).partida.final).toMatchObject({
      testigo: true,
      libretas: { juli: "invento_acusacion", bruno: null },
    });
  });

  it("insultar pierde en el acto, y un mensaje sexual vale lo mismo", () => {
    expect(correr("duda", { insulto: "bruno" }).partida).toMatchObject({ confianza: -100, amistad: -100 });
    expect(correr("duda", { alerta: "inapropiado" }).partida).toMatchObject({
      confianza: -100,
      amistad: -20,
      final: { id: "insulto", libretas: { juli: "insulto_norma" } },
    });
  });

  it("un daño real detiene el juego sin puntos ni castigo, aunque haya un insulto", () => {
    const { partida, sucesos } = correr("duda", { alerta: "riesgo", insulto: "norma" });
    expect(partida).toMatchObject({ confianza: -20, amistad: -20, respuestas: 0 });
    expect(sucesos).toEqual([
      { tipo: "final", final: { id: "riesgo", bruno: "duda", testigo: false, libretas: { juli: null, bruno: null } } },
    ]);
  });
});

describe("solo con respuestas sugeridas", () => {
  function recorrer(bruno: Actitud) {
    const caminos = new Map<string, number>();
    const usadas = new Set<IdSugerida>();
    const seguir = (partida: Partida, pasos: number): void => {
      expect(pasos).toBeLessThan(15);
      if (partida.final) {
        caminos.set(partida.final.id, (caminos.get(partida.final.id) ?? 0) + 1);
        return;
      }
      const opciones = sugeridas(partida);
      expect(opciones).toHaveLength(3);
      for (const id of opciones) {
        usadas.add(id);
        seguir(jugar(partida, lecturaSugerida(id)).partida, pasos + 1);
      }
    };
    seguir(empezar(bruno), 0);
    return { finales: [...caminos.keys()].sort(), usadas };
  }

  it("se llega a todos los finales y ninguna partida queda trabada", () => {
    expect(recorrer("duda").finales).toEqual(["A1", "B1", "C", "no_explica"]);
    // Si Bruno acusa, no explicar nada también termina en A2: lo aclara Sofi.
    expect(recorrer("acusa").finales).toEqual(["A2", "B2", "C"]);
  });

  it("las 22 respuestas aparecen en alguna partida", () => {
    expect(recorrer("duda").usadas.size).toBe(22);
  });
});
