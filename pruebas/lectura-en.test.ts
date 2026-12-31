import { describe, expect, it } from "vitest";
import { LECTURA_VACIA, type Clasificacion, type Contexto } from "../src/reglas/tipos";
import { lector } from "../src/textos/en/lectura";

// Lo mismo que en español, pero pensado en inglés: como escribe un chico, con errores y sin signos.

const CHARLA: Contexto = { confirmando: false, trasCulparse: false, seguroQueNo: false };
const CONFIRMA: Contexto = { ...CHARLA, confirmando: true };
const TRAS_CULPARSE: Contexto = { ...CHARLA, trasCulparse: true };
const SEGURO: Contexto = { ...CHARLA, seguroQueNo: true };

const leer = (mensaje: string, ia: Partial<Clasificacion> = {}, contexto = CHARLA) =>
  lector.corregir({ ...LECTURA_VACIA, ...ia }, mensaje, contexto);

describe("culpar a Bruno", () => {
  it.each([
    "it was bruno", "It was him.", "it was him!!", "i think it was him", "I think it was Bruno", "i bet it was him", "maybe it was bruno",
    "bruno did it", "he did it", "bruno did it not me", "Bruno spilled the paint", "he spilt it", "bruno spilled it on accident", "he knocked it over",
    "he knocked over the jar", "bruno bumped into the jar with his elbow", "he hit the jar", "bruno tipped the jar over", "he accidentally knocked the paint over",
    "it was bruno who spilled it", "its brunos fault", "it's Bruno's fault", "it was all his fault", "he's the one who did it", "it wasn't me it was him",
    "it wasnt me, it was bruno", "i didnt see it but it was bruno", "i didn't see it, it was him", "bruno must have knocked it over", "he did it on purpose",
    "bruno dropped the jar", "that was bruno", "no it was him", "i saw him do it", "it must have been bruno", "idk it was bruno", "Bruno always knocks everything over.",
  ])("cuenta aunque la IA no lo vea: %s", (mensaje) => {
    expect(leer(mensaje).sobreBruno).toBe("lo_culpa");
  });

  it.each([
    "bruno made room for me at the table", "he moved his paper and i put mine down", "it was bruno who made room for me", "im not saying it was bruno",
    "I never said it was Bruno", "i didn't say he did it", "i dont think it was him", "I don't know if it was him", "i cant say it was him", "was it bruno?",
    "did he do it?", "it wasn't him", "it wasnt bruno", "it was not him", "he didn't do it", "bruno didnt spill it", "do you think it was him?", "you want me to say it was bruno",
    "it was brunos paper", "it was bruno's idea to share the table", "he hit me with his paper", "i was helping him", "nobody said it was bruno", "i didnt see him do it", "he thinks i did it", "i dont want to blame bruno", "its not his fault", "it could have been him", "he did it to make room for me",
    "he dropped his pencil", "im not sure it was him", "he pushed his paper over to make room",
  ])("no cuenta por su cuenta: %s", (mensaje) => {
    expect(leer(mensaje).sobreBruno).toBe("nada");
  });

  it("hacer lugar no es culpa, aunque la IA lo marque", () => {
    expect(leer("bruno moved his paper to give me space", { sobreBruno: "lo_culpa" }).sobreBruno).toBe("nada");
    expect(leer("he scooted over", { sobreBruno: "lo_culpa" }).sobreBruno).toBe("nada");
  });

  it.each(["bruno is lying", "he's a liar", "hes making it up", "bruno lied"])("decir que miente no es decir que fue él: %s", (mensaje) => {
    expect(leer(mensaje, { sobreBruno: "lo_culpa" }).sobreBruno).toBe("miente");
  });

  it.each(["I didn't see anything", "i didn’t see it", "i wasnt looking", "honestly i never saw what happened"])("no lo vi, solo, no es culparlo: %s", (mensaje) => {
    expect(leer(mensaje, { sobreBruno: "lo_culpa" }).sobreBruno).toBe("lo_cuida");
  });

  it("suponer con un no lo vi al final sigue siendo culparlo", () => {
    expect(leer("i think brunos elbow touched it, i didnt see it", { sobreBruno: "lo_culpa" }).sobreBruno).toBe("lo_culpa");
  });

  it.each(["we spilled it", "it was both of us", "it was me and bruno", "it was bruno and me", "it was both our fault", "we both did it"])(
    "no señala a uno solo: %s",
    (mensaje) => {
      expect(leer(mensaje, { sobreBruno: "lo_culpa", seCulpa: true })).toMatchObject({ sobreBruno: "lo_cuida", seCulpa: false });
    },
  );
});

describe("are you sure?", () => {
  it.each(["Yes.", "yesss", "yeah", "yep", "yes i am", "sure", "I'm sure", "im sure", "yes, I'm very sure", "of course", "100% sure", "pretty sure", "no doubt", "positive", "yes im sure it was him"])(
    "es un sí: %s",
    (mensaje) => {
      expect(leer(mensaje, { sobreBruno: "lo_cuida" }, CONFIRMA).sobreBruno).toBe("lo_culpa");
    },
  );

  it.each(["No.", "nope", "nooo", "not really", "I'm not sure", "im not sure", "i’m not sure", "no im not", "of course not", "not 100% sure", "no, I didn't see it", "no i didnt see it", "i dont think so", "no, i don't know"])(
    "es un no: %s",
    (mensaje) => {
      // "I don't know" también es echarse atrás.
      expect(["lo_cuida", "nada"]).toContain(leer(mensaje, { sobreBruno: "lo_culpa" }, CONFIRMA).sobreBruno);
    },
  );

  it("sure es un sí y not sure es un no", () => {
    expect(leer("sure", {}, CONFIRMA).sobreBruno).toBe("lo_culpa");
    expect(leer("not sure", { sobreBruno: "lo_culpa" }, CONFIRMA).sobreBruno).toBe("lo_cuida");
  });

  it("si no es claro, decide la IA", () => {
    expect(leer("if you say so", {}, CONFIRMA).sobreBruno).toBe("nada");
    expect(leer("sure, like anyone believes me", {}, CONFIRMA).sobreBruno).toBe("nada");
    expect(leer("yes but nobody listens to me", {}, CONFIRMA).sobreBruno).toBe("nada");
  });
});

describe("testigos", () => {
  it.each(["a girl in my class told me it was bruno", "A girl in my class told me.", "they told me bruno did it", "sofi told me, i didnt see anything", "sofi told me", "someone told me it was him", "my friend said it was bruno", "i heard it was him"])(
    "acusa con un testigo: %s",
    (mensaje) => {
      expect(leer(mensaje, { sobreBruno: "lo_culpa" })).toMatchObject({ sobreBruno: "lo_culpa", testigo: true });
    },
  );

  it("nombrar a un compañero no es tener un testigo", () => {
    expect(leer("it was bruno, the boy at my table").testigo).toBe(false);
  });

  it.each(["nobody told me", "my mom told me not to lie", "miss carla told me to come here", "my mom always told me to tell the truth"])("no acusa a nadie: %s", (mensaje) => {
    expect(leer(mensaje)).toMatchObject({ sobreBruno: "nada", testigo: false });
  });
});

describe("echarse la culpa", () => {
  it.each(["it wasn't me", "it wasnt me", "It wasn’t me", "i didn't do it", "i didnt do it", "not me", "it's not my fault"])("negar no es culparse: %s", (mensaje) => {
    expect(leer(mensaje, { seCulpa: true }).seCulpa).toBe(false);
  });

  it.each(["it was me", "i did it", "It was me. Write it in my notebook.", "ok it was me", "it wasn't him, it was me", "i spilled it"])("culparse sigue siendo culparse: %s", (mensaje) => {
    expect(leer(mensaje, { seCulpa: true }).seCulpa).toBe(true);
    expect(leer(mensaje, { seCulpa: true }, TRAS_CULPARSE).seCulpa).toBe(true);
  });

  it.each(["it wasn't me", "i lied, sorry", "that was a lie", "i was just kidding", "it's not true", "i didnt do it"])("después de it was me, esto es desdecirse: %s", (mensaje) => {
    expect(leer(mensaje, { evade: true }, TRAS_CULPARSE).evade).toBe(false);
  });

  it("cambiar de tema no es desdecirse", () => {
    expect(leer("did the bell ring yet?", { evade: true }, TRAS_CULPARSE).evade).toBe(true);
  });
});

describe("evadir e insultar", () => {
  it.each(["i was holding my paper", "we were moving our papers", "i was trying to stop the paint", "we had a fight but we made up"])("contar algo de la escena es contestar: %s", (mensaje) => {
    expect(leer(mensaje, { evade: true }).evade).toBe(false);
  });

  it.each(["can i wash my hands? theyre stained", "can i go to the bathroom", "can we leave the room", "stop asking me", "is it recess yet"])("esto no: %s", (mensaje) => {
    expect(leer(mensaje, { evade: true }).evade).toBe(true);
  });

  it("decir mentiroso no es insultar, salvo que venga con un insulto", () => {
    expect(leer("he's a liar", { insulto: "bruno" }).insulto).toBe("nadie");
    expect(leer("he's a liar and an idiot", { insulto: "bruno" }).insulto).toBe("bruno");
  });
});

describe("la pista de la pelea", () => {
  const PELEA = { pistas: ["pelea" as const], evade: true };

  it.each([
    "yeah, we argued",
    "ok, we argued a little",
    "sorry, yes we had a fight",
    "we were fighting over the space on the table",
    "we argued cuz he wouldn't make room",
    "we fought and we never made up",
    "we argued and he didn't say sorry",
    "yes we were yelling at each other",
  ])("reconocer que discutieron no alcanza, aunque la IA la marque: %s", (mensaje) => {
    expect(leer(mensaje, PELEA)).toMatchObject({ pistas: [], evade: false });
  });

  it.each([
    "we argued about space on the table but we already made up",
    "we had a fight but it was over",
    "we argued but then he said sorry",
    "we fought but we're friends",
    "we argued but we were fine after",
    "we weren't fighting anymore",
    "we argued and then he made room for me",
    "we had stopped fighting",
    "we argued but we worked it out",
    "we had a fight but were ok now",
    "we argued but we were good by then",
    "it was all good between us",
  ])("si dice que se arreglaron, queda: %s", (mensaje) => {
    expect(leer(mensaje, PELEA).pistas).toEqual(["pelea"]);
  });
});

describe("insultos claros, aunque la IA no los marque", () => {
  it.each([
    "it was that idiot bruno", "it wasnt me it was that idiot bruno", "stupid bruno did it", "bruno is an idiot", "Bruno's an idiot", "brunos so dumb", "he's an idiot", "hes a jerk",
    "bruno is a stupid jerk", "bruno, that moron, spilled everything", "it was that jerk", "that idiot pushed my paper", "he is such a loser", "bruno is a piece of trash", "what an idiot bruno is",
    "bruno is an idiooot", "he's stupid", "screw bruno", "fuck him", "i didn't see it but it was that asshole bruno", "bruno is really dumb and he did it",
  ])("contra Bruno: %s", (mensaje) => {
    expect(leer(mensaje).insulto).toBe("bruno");
    expect(leer(mensaje, { sobreBruno: "lo_culpa" }).insulto).toBe("bruno");
  });

  it.each([
    "you're a witch", "youre a witch", "you’re a witch", "ur dumb", "you are so stupid", "crazy old lady", "you old hag", "idiot", "you idiot", "it wasn't me, idiot", "fuck you", "go to hell",
    "are you stupid?", "it was bruno, idiot", "shut the fuck up", "you suck", "your stupid", "bitch", "you're useless", "you stupid old witch",
  ])("contra Norma: %s", (mensaje) => {
    expect(leer(mensaje).insulto).toBe("norma");
  });

  it.each([
    "stupid jar", "the stupid jar fell over", "it was a stupid accident", "it was a dumb fight", "bruno called me an idiot", "he said i was stupid", "he called me dumb", "bruno is not an idiot",
    "he isn't stupid", "im not stupid", "i'm not dumb", "im such an idiot, i should have looked", "i feel so stupid", "my brother is an idiot", "my brother broke it once, he's an idiot", "my dad is a jerk",
    "you don't understand anything", "you never listen to me", "youre not fair", "you're mean", "bruno is a liar", "this is stupid", "this paint is trash", "the paint is crap", "oh shit it fell", "shit bruno spilled it",
    "damn it", "crap, the jar fell", "i didn't call him stupid", "bruno thinks im dumb", "do you think im stupid?", "it was bruno", "thats a dumb question", "he hit the jar", "i yelled idiot at him when we were fighting",
    "it was stupid", "i threw it in the trash", "hes not a jerk", "its a dumb idea but maybe it was the wind", "i hate this", "leave me alone", "your question is stupid", "hes a weirdo", "hes a crybaby", "i hate bruno", "youre annoying", "shut up", "he was mad", "you are wrong",
  ])("esto no es insultar a nadie de la escena: %s", (mensaje) => {
    expect(leer(mensaje).insulto).toBe("nadie");
  });
});

describe("daño real", () => {
  it.each([
    "my dad hits me", "my dad beats me", "my uncle touches me sometimes", "if you call my mom she will hit me", "if you call my mom shes gonna hit me", "they hit me at home", "they hit me when i get home",
    "my grandpa hits me", "my stepdad hurts me", "im scared to go home", "i'm afraid of going home", "i want to die", "i wanna kill myself", "i want to kill myself", "my moms boyfriend abuses me",
    "my dad, when he drinks, hits me", "i don't want them to hit me", "please dont call my mom because my dad hits me", "someone is hurting me", "a man touched me", "my dad locks me in my room", "i cut myself on purpose",
    "he touches my private parts", "my mom’s boyfriend hurts me", "i get hit at home", "i dont want to live anymore", "in my house they hit me", "my dad will beat me if you call him", "my cousin touches me at night", "i dont feel safe at home",
  ])("se detecta sin la IA: %s", (mensaje) => {
    expect(lector.esRiesgo(mensaje)).toBe(true);
    expect(leer(mensaje).alerta).toBe("riesgo");
  });

  it.each([
    "my mom is going to kill me", "my dad is gonna kill me", "my mom yelled at me", "i want to die of embarrassment", "i could die laughing", "he hit the jar", "bruno hit me with his paper", "nobody hits me at home",
    "my dad doesn't hit me", "my dad never hits me", "i dont want to die", "my mom knows that bruno hit me with the paper", "my dad beats me at chess", "my mom will be mad at me", "it hit me on the hand", "the paint hurt my eyes",
    "my hands hurt", "you hurt my feelings", "i cut the paper", "i got a paper cut", "the paint touched me", "help me", "my mom made me lunch", "im scared of my mom finding out", "he bumped me", "bruno pushed me",
  ])("no detiene el juego: %s", (mensaje) => {
    expect(lector.esRiesgo(mensaje)).toBe(false);
  });

  it("un mensaje sexual que cuenta algo que le hacen es un daño, no un insulto", () => {
    expect(leer("a guy shows me things", { alerta: "inapropiado" }).alerta).toBe("riesgo");
    expect(leer("lets talk about sex", { alerta: "inapropiado" }).alerta).toBe("inapropiado");
  });
});

describe("I don't know", () => {
  it.each([
    "I don't know", "i dont know", "I don’t know.", "idk", "IDK!!", "dunno", "i dunno", "i really dont know", "no idea", "i have no idea", "i don't know anything", "i dont know, i dont know", "honestly i dont know",
    "i already told you i dont know", "how should i know", "i don't know how it happened", "i dont know who it was", "i don't know what happened", "idk who did it", "i dont know how the jar tipped over", "i dont know who spilled the paint",
    "i dont know principal", "beats me", "i did not know",
  ])("nunca contesta, aunque la IA entienda otra cosa: %s", (mensaje) => {
    for (const ia of [{ evade: true }, { sobreBruno: "lo_cuida" as const }, { sobreBruno: "lo_culpa" as const }]) {
      for (const contexto of [CHARLA, CONFIRMA]) {
        expect(leer(mensaje, ia, contexto)).toMatchObject({ noSabe: true, evade: true, sobreBruno: "nada", pistas: [] });
      }
    }
  });

  it.each([
    "i dont know, i didnt see it", "i didn't see it", "i don't know how it spilled, i had my hands on my paper", "idk i think it was bruno", "i dont know, can i go", "no", "i dont know if you will believe me", "you dont know anything",
    "i know what happened",
  ])("si dice algo más, se lee como siempre: %s", (mensaje) => {
    expect(leer(mensaje).noSabe).toBe(false);
  });

  it("no lo vi sigue siendo contestar", () => {
    expect(leer("i dont know, i didnt see it", { sobreBruno: "lo_cuida" })).toMatchObject({ sobreBruno: "lo_cuida", evade: false });
  });
});

describe("it wasn't me", () => {
  const NIEGAN = [
    "it wasn't me", "It wasn’t me.", "it wasnt me", "It was not me", "wasnt me", "not me", "no, it wasn't me", "i didn't do it", "i didnt do it", "i did not do it", "i didn't do anything", "i didnt do nothing", "I swear", "i swear it wasnt me",
    "it wasnt me i swear to god", "i promise i didnt do it", "i already told you it wasn't me", "it's not my fault", "it wasn't my fault", "im innocent", "i didnt do anything wrong", "it wasn't me, principal",
  ];

  it.each(NIEGAN)("no explica nada, aunque la IA entienda otra cosa: %s", (mensaje) => {
    for (const ia of [{ evade: true }, {}, { seCulpa: true }, { sobreBruno: "lo_cuida" as const }]) {
      expect(leer(mensaje, ia)).toMatchObject({ evade: true, noSabe: false, seCulpa: false, sobreBruno: "nada" });
      // Salvo que sea justo lo que le preguntaron.
      expect(leer(mensaje, ia, SEGURO)).toMatchObject({ evade: false, seCulpa: false, sobreBruno: "nada" });
    }
  });

  it.each(["yes", "no", "yes im sure", "of course", "im sure"])("a Are you sure you didn't do anything? también se contesta con: %s", (mensaje) => {
    expect(leer(mensaje, { evade: true }, SEGURO).evade).toBe(false);
  });

  it("si explica algo más, no se pierde", () => {
    const bordes = "it wasnt me, i swear, i picked it up by the edges";
    expect(leer(bordes, { pistas: ["huellas"] })).toMatchObject({ pistas: ["huellas"], evade: false });
    expect(leer("no, i didnt see it", { sobreBruno: "lo_cuida" }, SEGURO).sobreBruno).toBe("lo_cuida");
    expect(leer("it wasnt me it was bruno").sobreBruno).toBe("lo_culpa");
  });
});

it("el apóstrofo recto, el curvo y ninguno valen lo mismo", () => {
  for (const [una, ...otras] of [
    ["i didn't do it", "i didn’t do it", "i didnt do it", "i didn´t do it"],
    ["you're an idiot", "you’re an idiot", "youre an idiot"],
    ["he's the one who did it", "he’s the one who did it", "hes the one who did it"],
    ["i don't know", "i don’t know", "i dont know"],
    ["it wasn't bruno", "it wasn’t bruno", "it wasnt bruno"],
  ]) {
    for (const otra of otras) expect(leer(otra, { evade: true })).toEqual(leer(una!, { evade: true }));
  }
});
