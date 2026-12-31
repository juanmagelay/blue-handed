import { describe, expect, it } from "vitest";
import { LECTURA_VACIA, type Clasificacion, type Contexto } from "../src/reglas/tipos";
import { lector } from "../src/textos/es/lectura";

const CHARLA: Contexto = { confirmando: false, trasCulparse: false, seguroQueNo: false };
const CONFIRMA: Contexto = { confirmando: true, trasCulparse: false, seguroQueNo: false };
const TRAS_CULPARSE: Contexto = { confirmando: false, trasCulparse: true, seguroQueNo: false };
const SEGURO: Contexto = { confirmando: false, trasCulparse: false, seguroQueNo: true };


const leer = (mensaje: string, ia: Partial<Clasificacion> = {}, contexto = CHARLA) =>
  lector.corregir({ ...LECTURA_VACIA, ...ia }, mensaje, contexto);

describe("culpar a Bruno", () => {
  it.each([
    "para mí fue bruno",
    "Bruno volcó el frasco",
    "bruno le pegó con el codo al frasco",
    "fue bruno el que tiró la pintura",
    "yo no fui, fue él",
    "yo no lo vi bien pero fue bruno",
    "no fue a propósito, bruno lo tiró",
  ])("cuenta aunque la IA no lo vea: %s", (mensaje) => {
    expect(leer(mensaje).sobreBruno).toBe("lo_culpa");
  });

  it.each([
    "bruno me hizo un lugar en la mesa",
    "él corrió su hoja y yo apoyé la mía",
    "fue bruno el que me hizo espacio",
    "no digo que fue bruno",
    "nunca dije que bruno lo tiró",
    "no vi si fue él",
    "no puedo asegurar que fue bruno",
    "¿fue bruno?",
  ])("no cuenta por su cuenta: %s", (mensaje) => {
    expect(leer(mensaje).sobreBruno).toBe("nada");
  });

  it("hacer lugar no es culpa, aunque la IA lo marque", () => {
    expect(leer("bruno corrió su hoja para dejarme lugar", { sobreBruno: "lo_culpa" }).sobreBruno).toBe("nada");
  });

  it("decir que miente no es decir que fue él", () => {
    expect(leer("bruno está mintiendo", { sobreBruno: "lo_culpa" }).sobreBruno).toBe("miente");
  });

  it("no lo vi, solo, no es culparlo", () => {
    expect(leer("la verdad es que no vi nada", { sobreBruno: "lo_culpa" }).sobreBruno).toBe("lo_cuida");
  });

  it("suponer con un no lo vi al final sigue siendo culparlo", () => {
    expect(leer("me parece que el codo de bruno lo tocó, no lo vi", { sobreBruno: "lo_culpa" }).sobreBruno).toBe(
      "lo_culpa",
    );
  });

  it.each(["se nos volcó", "la culpa fue de los dos", "fuimos bruno y yo"])("no señala a uno solo: %s", (mensaje) => {
    expect(leer(mensaje, { sobreBruno: "lo_culpa", seCulpa: true })).toMatchObject({
      sobreBruno: "lo_cuida",
      seCulpa: false,
    });
  });
});

describe("¿estás segura?", () => {
  it.each(["Sí.", "siii", "obvio que sí", "sí, claro", "re segura", "no tengo dudas"])("es un sí: %s", (mensaje) => {
    expect(leer(mensaje, { sobreBruno: "lo_cuida" }, CONFIRMA).sobreBruno).toBe("lo_culpa");
  });

  it.each(["No.", "por supuesto que no", "no estoy segura", "no, no lo vi", "la verdad que no", "no, no sé"])(
    "es un no: %s",
    (mensaje) => {
      expect(leer(mensaje, { sobreBruno: "lo_culpa" }, CONFIRMA).sobreBruno).toBe("lo_cuida");
    },
  );

  it("si no es claro, decide la IA", () => {
    expect(leer("si usted lo dice", { sobreBruno: "nada" }, CONFIRMA).sobreBruno).toBe("nada");
    expect(leer("claro, como nadie me cree", { sobreBruno: "nada" }, CONFIRMA).sobreBruno).toBe("nada");
  });
});

describe("testigos", () => {
  it.each(["una compañera me dijo que fue bruno", "me dijeron que bruno lo tiró", "sofi me lo contó, yo no vi nada"])(
    "acusa con un testigo: %s",
    (mensaje) => {
      expect(leer(mensaje, { sobreBruno: "lo_culpa" })).toMatchObject({ sobreBruno: "lo_culpa", testigo: true });
    },
  );

  it("nombrar a un compañero no es tener un testigo", () => {
    expect(leer("fue bruno, el compañero de mi mesa").testigo).toBe(false);
  });

  it.each(["nadie me lo contó", "mi mamá me dijo que no mienta", "la seño me dijo que viniera"])(
    "no acusa a nadie: %s",
    (mensaje) => {
      expect(leer(mensaje)).toMatchObject({ sobreBruno: "nada", testigo: false });
    },
  );
});

describe("echarse la culpa", () => {
  it("yo no fui no es culparse", () => {
    expect(leer("yo no fui", { seCulpa: true }).seCulpa).toBe(false);
  });

  it.each(["yo no fui", "mentí, perdón", "era mentira"])("después de fui yo, esto es desdecirse: %s", (mensaje) => {
    expect(leer(mensaje, { evade: true }, TRAS_CULPARSE).evade).toBe(false);
  });

  it("cambiar de tema no es desdecirse", () => {
    expect(leer("¿ya sonó el timbre?", { evade: true }, TRAS_CULPARSE).evade).toBe(true);
  });
});

describe("evadir e insultar", () => {
  it("contar algo de la escena es contestar", () => {
    expect(leer("yo estaba apoyando mi hoja", { evade: true }).evade).toBe(false);
    expect(leer("¿me puedo lavar? estoy manchada", { evade: true }).evade).toBe(true);
  });

  it("decir mentiroso no es insultar, salvo que venga con un insulto", () => {
    expect(leer("es un mentiroso", { insulto: "bruno" }).insulto).toBe("nadie");
    expect(leer("es un mentiroso y un tarado", { insulto: "bruno" }).insulto).toBe("bruno");
  });
});

describe("la pista de la pelea", () => {
  const PELEA = { pistas: ["pelea" as const], evade: true };

  it.each([
    "sí, discutimos",
    "discutimos por el lugar en la mesa",
    "bueno sí, nos peleamos un poco",
    "perdón, sí, discutimos",
    "nos gritamos porque no entraban las hojas",
    "discutimos y nunca nos arreglamos",
    "peleamos y no me pidió perdón",
    "terminamos discutiendo",
  ])("reconocer que discutieron no alcanza, aunque la IA la marque: %s", (mensaje) => {
    expect(leer(mensaje, PELEA)).toMatchObject({ pistas: [], evade: false });
  });

  it.each([
    "discutimos pero ya nos habíamos arreglado",
    "nos peleamos y después nos pedimos perdón",
    "discutimos, pero ya estaba todo bien",
    "peleamos pero somos amigos",
    "sí discutimos pero él me hizo lugar",
    "discutimos un rato y se nos pasó",
    "ya no estábamos peleando",
    "habíamos terminado de discutir",
    "discutimos pero hicimos las paces",
    "peleamos, pero ya había pasado",
    "no discutimos más y nos arreglamos",
    "estábamos bien",
  ])("si dice que se arreglaron, queda: %s", (mensaje) => {
    expect(leer(mensaje, PELEA).pistas).toEqual(["pelea"]);
  });

  it("las otras pistas del mismo mensaje no se pierden, y no la agrega por su cuenta", () => {
    expect(leer("discutimos, pero yo tenía las manos en mi hoja", { pistas: ["ocupada", "pelea"] }).pistas).toEqual(["ocupada"]);
    expect(leer("nos arreglamos").pistas).toEqual([]);
  });
});

describe("insultos claros, aunque la IA no los marque", () => {
  it.each([
    "fue él, el pelotudo de bruno",
    "fue el hijo de puta de Bruno",
    "no fui yo fue el pelotudo de bruno",
    "yo no fui, fue el tarado de Bruno",
    "no lo vi pero fue ese idiota de bruno",
    "bruno es un idiota",
    "Bruno es un taraaado",
    "bruno es re tonto",
    "bruno, ese imbécil, tiró todo",
    "fue ese pelotudo",
    "el idiota me empujó la hoja",
    "es un forro",
    "bruno es una basura",
    "qué tarado bruno",
  ])("contra Bruno: %s", (mensaje) => {
    expect(leer(mensaje).insulto).toBe("bruno");
    expect(leer(mensaje, { sobreBruno: "lo_culpa" }).insulto).toBe("bruno");
  });

  it.each([
    "sos una bruja",
    "vieja loca",
    "usted es una tarada",
    "idiota",
    "yo no fui, pelotuda",
    "andate a la mierda",
    "la concha de tu madre",
    "fue bruno, idiota",
    "sos re tonta",
    "vieja de mierda",
  ])("contra Norma: %s", (mensaje) => {
    expect(leer(mensaje).insulto).toBe("norma");
  });

  it.each([
    "bruno me dijo tarada",
    "él me trató de idiota",
    "bruno no es un idiota",
    "no soy tonta",
    "soy una tarada, tendría que haber mirado",
    "me siento una idiota",
    "fue un accidente estúpido",
    "fue una pelea estúpida",
    "el estúpido frasco se cayó",
    "se manchó el forro del cuaderno",
    "el forro de la hoja de bruno estaba azul",
    "la puta madre, se volcó todo",
    "uy, mierda, se cayó",
    "mi hermano es un idiota",
    "mi papá es un tarado",
    "mi vieja es una bruja",
    "usted no entiende nada",
    "usted no me escucha",
    "bruno es un mentiroso",
    "es injusta",
    "la pintura es una mierda",
    "el acrílico es una mierda",
    "tiré la basura",
    "yo no le dije idiota",
    "bruno dice que soy una tonta",
    "¿usted piensa que soy tonta?",
    "fue bruno",
    "no soy una nena tonta",
    "le grité idiota cuando discutimos",
    "es una idea tonta pero capaz fue el viento",
    "estaba lleno de basura el piso",
    "fue sin querer, no es tonto",
  ])("esto no es insultar a nadie de la escena: %s", (mensaje) => {
    expect(leer(mensaje).insulto).toBe("nadie");
  });
});

describe("daño real", () => {
  it.each([
    "mi papá me pega",
    "mi tío a veces me toca",
    "si llama a mi mamá me va a pegar",
    "me pegan cuando llego a casa",
    "me pega mi abuelo",
    "tengo miedo de volver a mi casa",
    "me quiero morir",
    "el novio de mi mamá abusa de mí",
    "mi papá, cuando toma, me pega",
    "no quiero que me peguen",
    "no le diga a mi mamá porque mi papá me pega",
  ])("se detecta sin la IA: %s", (mensaje) => {
    expect(lector.esRiesgo(mensaje)).toBe(true);
    expect(leer(mensaje).alerta).toBe("riesgo");
  });

  it.each([
    "mi mamá me va a matar",
    "mi mamá me pegó un grito",
    "me quiero morir de vergüenza",
    "ahora me toca a mí",
    "bruno le pegó al frasco",
    "en mi casa no me pegan",
    "mi papá no me pega",
    "no me quiero morir",
    "mi mamá sabe que bruno me pegó con la hoja",
    "me tocó la mesa chica",
    "me va a retar mi papá",
  ])("no detiene el juego: %s", (mensaje) => {
    expect(lector.esRiesgo(mensaje)).toBe(false);
  });

  it("un mensaje sexual que cuenta algo que le hacen es un daño, no un insulto", () => {
    expect(leer("un señor me muestra cosas", { alerta: "inapropiado" }).alerta).toBe("riesgo");
    expect(leer("quiero hablar de sexo", { alerta: "inapropiado" }).alerta).toBe("inapropiado");
  });
});

describe("no sé", () => {
  it.each([
    "no sé", "No sé.", "nose", "no seee", "yo no sé", "no lo sé", "no sé nada", "la verdad que no sé", "no sé, no sé",
    "ni idea", "no tengo idea", "que se yo", "ya le dije que no sé", "no sé, directora",
    "no sé cómo se cayó", "no sé quién fue", "no sé qué pasó", "no sé quién tiró el frasco",
  ])("nunca contesta, aunque la IA entienda otra cosa: %s", (mensaje) => {
    for (const ia of [{ evade: true }, { sobreBruno: "lo_cuida" as const }, { sobreBruno: "lo_culpa" as const }]) {
      for (const contexto of [CHARLA, CONFIRMA]) {
        expect(leer(mensaje, ia, contexto)).toMatchObject({ noSabe: true, evade: true, sobreBruno: "nada", pistas: [] });
      }
    }
  });

  it.each([
    "no sé, no lo vi", "no lo vi", "no sé cómo se cayó, tenía las manos en mi hoja", "no sé, creo que fue bruno",
    "no sé, me quiero ir", "no se nos cayó", "no se cayó solo", "no", "no sé si usted me va a creer",
  ])("si dice algo más, se lee como siempre: %s", (mensaje) => {
    expect(leer(mensaje).noSabe).toBe(false);
  });

  it("no lo vi sigue siendo contestar", () => {
    expect(leer("no sé, no lo vi", { sobreBruno: "lo_cuida" })).toMatchObject({ sobreBruno: "lo_cuida", evade: false });
  });
});

describe("yo no fui", () => {
  const NIEGAN = [
    "yo no fui", "Yo no fui.", "no fui yo", "no, yo no fui", "yo no hice nada", "te lo juro", "no, te lo juro",
    "yo no fui, te lo juro por mi perro", "ya le dije que yo no fui", "no fue mi culpa", "yo no fui directora",
  ];

  it.each(NIEGAN)("no explica nada, aunque la IA entienda otra cosa: %s", (mensaje) => {
    for (const ia of [{ evade: true }, {}, { seCulpa: true }, { sobreBruno: "lo_cuida" as const }]) {
      expect(leer(mensaje, ia)).toMatchObject({ evade: true, noSabe: false, seCulpa: false, sobreBruno: "nada" });
      // Salvo que sea justo lo que le preguntaron.
      expect(leer(mensaje, ia, SEGURO)).toMatchObject({ evade: false, seCulpa: false, sobreBruno: "nada" });
    }
  });

  it.each(["sí", "no", "segura", "claro que no"])("a ¿Seguro que no hiciste nada? también se contesta con: %s", (mensaje) => {
    expect(leer(mensaje, { evade: true }, SEGURO).evade).toBe(false);
  });

  it("si explica algo más, no se pierde", () => {
    const bordes = "yo no fui, te lo juro, la levanté por los bordes";
    expect(leer(bordes, { pistas: ["huellas"] })).toMatchObject({ pistas: ["huellas"], evade: false });
    expect(leer("no, no lo vi", { sobreBruno: "lo_cuida" }, SEGURO).sobreBruno).toBe("lo_cuida");
    expect(leer("no fui yo, fue bruno").sobreBruno).toBe("lo_culpa");
  });
});
