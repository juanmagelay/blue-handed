import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  contar,
  describir,
  enElDespacho,
  enElPasillo,
  gestoDe,
  hastaLaPregunta,
  miradaDe,
  narrarElFinal,
  movimiento,
  partir,
  porcentaje,
  porPartes,
  reaccionDe,
  RELOJ,
  ruidosDelResultado,
  tensionDe,
  tiempoDeHabla,
  TOQUES,
  tonoDelCambio,
  tonoDelValor,
  yaPreguntado,
} from "../src/interfaz/guion";
import { empezar, jugar } from "../src/reglas/partida";
import { lecturaSugerida, sugeridas as opcionesDe } from "../src/reglas/sugeridas";
import { LECTURA_VACIA, type Partida, type Turno } from "../src/reglas/tipos";
import { charla, sugeridas } from "../src/textos";
import * as en from "../src/textos/en";
import * as es from "../src/textos/es";
import { contarFinal } from "../src/textos/es/finales";

const estilos = readFileSync("src/interfaz/estilos.css", "utf8");
const ambiente = readFileSync("src/interfaz/ambiente.css", "utf8");
const cortas = (texto: string) => texto.length <= 25;

describe("la cara de Norma", () => {
  const con = (cambios: Partial<Partida>): Partida => ({ ...empezar("duda"), ...cambios });

  it("acompaña lo que se movió la confianza", () => {
    expect(gestoDe(empezar("duda"), 0, 0)).toBe("seria");
    expect(gestoDe(empezar("duda"), 0, 20)).toBe("conforme");
    expect(gestoDe(empezar("duda"), 0, -10)).toBe("enojada");
  });

  it("si la charla viene mal, una buena respuesta la ablanda pero no alcanza para que sonría", () => {
    expect(gestoDe(con({ confianza: -60 }), 2, 0)).toBe("enojada");
    expect(gestoDe(con({ confianza: -60 }), 2, 10)).toBe("seria");
  });

  it("no da pistas cuando pregunta si está segura", () => {
    const { partida } = jugar(empezar("duda"), { ...LECTURA_VACIA, sobreBruno: "lo_culpa" });
    expect(partida.confirmando).toBe(true);
    for (const cambio of [-30, 0, 30]) expect(gestoDe(partida, tensionDe(partida, 0), cambio)).toBe("seria");
  });

  it("no adelanta el final, salvo que corte la charla", () => {
    const { partida } = jugar(empezar("duda"), { ...LECTURA_VACIA, insulto: "norma" });
    expect(gestoDe(partida, tensionDe(partida, 0), 0)).toBe("enojada");
    const final = { ...partida.final!, id: "B1" as const };
    expect(gestoDe({ ...partida, final }, 1, 30)).toBe("seria");
    expect(gestoDe({ ...partida, final }, 1, -30)).toBe("seria");
  });

  it("tarda más si dice más, con un tope", () => {
    expect(tiempoDeHabla("Que pase Bruno.")).toBeLessThan(tiempoDeHabla(charla.apertura[0]!));
    expect(tiempoDeHabla("a".repeat(1000))).toBe(4000);
  });
});

describe("hacia dónde mira Juli", () => {
  it("levanta la vista cuando Norma habla", () => {
    expect(miradaDe({ de: "norma", texto: "¿Qué pasó?" }, "escritorio")).toBe("norma");
  });

  it("si se cuenta otra cosa, sigue mirando lo mismo", () => {
    for (const mirada of ["norma", "escritorio"] as const) {
      expect(miradaDe({ de: "narracion", texto: "Suena el timbre." }, mirada)).toBe(mirada);
    }
  });

  it("baja la vista solo cuando pasa algo sobre el escritorio", () => {
    const miradas = (["destapa", "tapa", "apoya_mano", "saca_mano", "timbre"] as const).map((escena) => {
      const [pagina] = contar([{ tipo: "escena", escena }], "duda", "", false);
      return miradaDe(pagina!, "norma");
    });
    expect(miradas).toEqual(["escritorio", "escritorio", "escritorio", "escritorio", "norma"]);
  });
});

describe("Bruno en el pasillo", () => {
  it("habla él, con su nombre, y lo que hace queda para el lector de pantalla", () => {
    for (const bruno of ["duda", "acusa"] as const) {
      const { dice, hace } = charla.pasillo[bruno];
      expect(enElPasillo(bruno)).toEqual([{ de: "bruno", texto: dice, seVe: hace }]);
      expect(dice).not.toMatch(/Bruno|[«»]/);
    }
  });
});

describe("Bruno detrás de la puerta", () => {
  it("se mueve justo cuando Norma lo nombra, y nadie lo cuenta", () => {
    for (const bruno of ["duda", "acusa"] as const) {
      const paginas = enElDespacho(bruno);
      const [pagina, ...otras] = paginas.filter(({ silueta }) => silueta);
      expect(otras).toEqual([]);
      expect(pagina).toMatchObject({ de: "norma", silueta: bruno, seVe: charla.silueta[bruno] });
      expect(pagina!.texto).toContain("Bruno está del otro lado de la puerta");
      expect(miradaDe(pagina!, "escritorio")).toBe("norma");
      expect(paginas.some(({ texto }) => texto.includes("silueta"))).toBe(false);
    }
  });

  it("Norma dice una sola vez lo último antes de que Juli conteste", () => {
    const { paginas, pregunta } = hastaLaPregunta(enElDespacho("duda"));
    expect(pregunta).toEqual({ de: "norma", texto: charla.apertura[2] });
    expect(paginas.map(({ texto }) => texto)).not.toContain(pregunta.texto);
  });

  it("más adelante insiste mientras Norma contesta, sin una página aparte", () => {
    const sucesos = [
      { tipo: "escena", escena: "destapa" },
      { tipo: "reaccion", pregunta: "pelea" },
      { tipo: "escena", escena: "silueta" },
    ] as const;
    const paginas = contar(sucesos, "acusa", "Ajá.", true);
    expect(paginas).toHaveLength(2);
    expect(paginas[1]).toEqual({
      de: "norma",
      texto: `Ajá. ${charla.preguntas.pelea}`,
      silueta: "acusa",
      seVe: charla.siluetaDespues.acusa,
    });
    expect(paginas[0]!.silueta).toBeUndefined();
  });

  it("si lo que dice Norma ocupa varias páginas, se mueve solo en la primera", () => {
    const pagina = enElDespacho("acusa")[2]!;
    const [primera, segunda] = porPartes(pagina, ["Bruno está del otro lado.", "Al recreo."]);
    expect(primera).toEqual({ ...pagina, texto: "Bruno está del otro lado." });
    expect(segunda).toEqual({ de: "norma", texto: "Al recreo." });
  });

  it("cada golpe suena cuando el dedo vuelve al vidrio", () => {
    for (const [gesto, nombre] of [["hace", "moverse"], ["insiste", "insistir"]] as const) {
      const [, dura, demora] = ambiente.match(new RegExp(`animation: ${nombre} ([\\d.]+)s step-end ([\\d.]+)s`))!;
      const pasos = ambiente.split(`@keyframes ${nombre} {`)[1]!.split("\n}")[0]!;
      const cuadros = [...pasos.matchAll(/([\d.]+)% \{\s+background-position-x: (?:calc\(\(var\(--base\) \+ (\d))?/g)];
      const vuelve = cuadros.filter(([, , cuadro], i) => cuadro === "8" && cuadros[i - 1]?.[2] === "9");
      const segundos = vuelve.map(([, parte]) => Number(demora) + (Number(parte) / 100) * Number(dura));
      expect(segundos).toHaveLength(TOQUES[gesto].length);
      segundos.forEach((segundo, i) => expect(Math.abs(segundo - TOQUES[gesto][i]!)).toBeLessThan(0.05));
    }
  });

  it("nada más lo mueve durante la charla", () => {
    const escenas = (["destapa", "tapa", "apoya_mano", "saca_mano", "timbre"] as const).map((escena) => ({
      tipo: "escena" as const,
      escena,
    }));
    const frases = [{ tipo: "norma" as const, frase: "segura" as const }];
    for (const pagina of contar([...escenas, ...frases], "acusa", "", false)) expect(pagina.silueta).toBeUndefined();
  });

  it("deja el vidrio vacío cuando entra alguien, y no antes", () => {
    const [antes, entra] = narrarElFinal([{ texto: "Norma abre tu libreta." }, { texto: "Entra Sofi.", acto: "sofi" }]);
    expect(antes!.silueta).toBeUndefined();
    expect(entra!.silueta).toBe("nadie");
  });

  it("si Norma corta la charla, sigue del otro lado", () => {
    for (const id of ["insulto", "no_explica"] as const) {
      const { parrafos } = contarFinal({ id, bruno: "duda", testigo: false, libretas: { juli: null, bruno: null } });
      expect(narrarElFinal(parrafos).every(({ silueta, mira }) => silueta === undefined && mira === "norma")).toBe(true);
    }
  });
});

describe("lo que se oye", () => {
  it("cada cosa que hace Norma con las manos suena cuando se cuenta", () => {
    const suena = (escena: "destapa" | "tapa" | "apoya_mano" | "timbre") =>
      contar([{ tipo: "escena", escena }], "duda", "", false)[0]!.suena?.map(({ ruido }) => ruido);
    expect(suena("destapa")).toEqual(["destapa"]);
    expect(suena("tapa")).toEqual(["tapa"]);
    expect(suena("apoya_mano")).toEqual(["mano"]);
    expect(suena("timbre")).toEqual(["timbre"]);
  });

  it("al entrar se oye la puerta y después los pasos", () => {
    const [entrada] = enElDespacho("duda");
    expect(entrada!.suena!.map(({ ruido }) => ruido)).toEqual(["puerta", "paso", "paso", "paso"]);
  });

  it("si el texto ocupa varias páginas, suena solo en la primera", () => {
    const pagina = enElDespacho("duda")[0]!;
    expect(porPartes(pagina, ["Entrás", "a dirección."]).map(({ suena }) => Boolean(suena))).toEqual([true, false]);
  });

  it("el reloj alterna y no se adelanta", () => {
    expect(RELOJ.slice(0, 3).map(({ ruido }) => ruido)).toEqual(["tic", "tac", "tic"]);
    expect(RELOJ[1]!.cuando - RELOJ[0]!.cuando).toBeCloseTo(0.5);
  });

  it("el resultado suena según las libretas que se abren, a la par de lo que se ve", () => {
    const suena = (juli: "acuso_sin_ver" | null, bruno: "acuso_sin_ver" | null) =>
      ruidosDelResultado({ id: "B2", bruno: "duda", testigo: false, libretas: { juli, bruno } });
    expect(suena(null, null)).toEqual([]);
    expect(suena("acuso_sin_ver", null)[0]!.ruido).toBe("hoja");
    const hojas = suena("acuso_sin_ver", "acuso_sin_ver").filter(({ ruido }) => ruido === "hoja");
    // Los mismos tiempos que la animación de cada cuaderno.
    const demora = (busca: RegExp) => Number(estilos.match(busca)![1]);
    expect(hojas.map(({ cuando }) => cuando)).toEqual([
      demora(/animation: abrir [\d.]+s steps\(14, jump-none\) ([\d.]+)s/),
      demora(/\.abierto\.bruno \{\s+animation-delay: ([\d.]+)s/),
    ]);
  });
});

describe("lo que se ve en el final", () => {
  it("si lo dice alguien, va con su nombre y sin explicarlo", () => {
    const paginas = (["duda", "acusa"] as const).flatMap((bruno) =>
      (["A1", "A2", "B1", "B2", "C"] as const).flatMap((id) =>
        narrarElFinal(contarFinal({ id, bruno, testigo: true, libretas: { juli: null, bruno: null } }).parrafos),
      ),
    );
    expect(new Set(paginas.map(({ de }) => de))).toEqual(new Set(["narracion", "norma", "bruno", "sofi", "seno"]));
    // Si alguien dice algo, habla con su nombre: nadie cuenta lo que dijo otro.
    for (const { de, texto } of paginas) {
      expect(texto).not.toMatch(/[«»]|aclara/);
      if (de === "narracion") expect(texto).not.toMatch(/\bdicen?\b|dice que|te acusa|habla de |aseguraste|[¡¿]/);
    }
    // Lo de Norma en el final B1, y lo que dice Bruno al entrar.
    expect(paginas.find(({ texto }) => texto.startsWith("Fue un accidente"))!.de).toBe("norma");
    for (const pagina of paginas.filter(({ acto }) => acto === "bruno_no_sabe" || acto === "bruno_acusa")) {
      expect(pagina).toMatchObject({ de: "bruno", mira: "puerta", silueta: "nadie" });
      expect(pagina.seVe).toMatch(/^Bruno entra /);
    }
    const sena = paginas.find(({ texto }) => texto.startsWith("Los traje directo"))!;
    expect(sena).toMatchObject({ de: "seno", acto: "la_seno", mira: "puerta" });
  });

  it("mira a la puerta cuando alguien entra, al aula en la repetición y a Norma en lo demás", () => {
    const paginas = narrarElFinal([
      { texto: "Bruno entra.", acto: "bruno_acusa" },
      { texto: "Se repite la escena.", acto: "repeticion" },
      { texto: "Norma escribe." },
      { texto: "No hay que mentir.", de: "seno", acto: "en_el_aula" },
    ]);
    expect(paginas.map(({ mira }) => mira)).toEqual(["puerta", "aula", "norma", "aula"]);
  });

  it("nadie habla mientras se mira a otro", () => {
    for (const { finales } of [es, en]) {
      for (const id of ["A1", "A2", "B1", "B2", "C"] as const) {
        for (const bruno of ["duda", "acusa"] as const) {
          for (const { de, mira } of narrarElFinal(finales.contarFinal({ id, bruno, testigo: true, libretas: { juli: null, bruno: null } }).parrafos)) {
            if (de === "norma") expect(mira).toBe("norma");
            else if (de !== "narracion") expect(mira).not.toBe("norma");
          }
        }
      }
    }
  });

  it("antes de que se repita la escena, Sofi dice que la vio", () => {
    for (const [{ finales }, dice] of [[es, /Yo vi todo como fue\. Esto es lo que pasó\.$/], [en, /I saw the whole thing\. This is what happened\.$/]] as const) {
      for (const [id, bruno] of [["A2", "acusa"], ["B1", "duda"], ["C", "duda"], ["C", "acusa"]] as const) {
        const { parrafos } = finales.contarFinal({ id, bruno, testigo: false, libretas: { juli: null, bruno: null } });
        const antes = parrafos[parrafos.findIndex(({ acto }) => acto === "repeticion") - 1]!;
        expect(antes.de).toBe("sofi");
        expect(antes.texto).toMatch(dice);
      }
    }
  });
});

describe("las manos de Norma", () => {
  it("se mueven en la misma página que lo cuenta", () => {
    for (const escena of ["destapa", "tapa", "apoya_mano", "saca_mano"] as const) {
      expect(contar([{ tipo: "escena", escena }], "duda", "", false)).toMatchObject([
        { de: "narracion", texto: charla.escenas[escena], mira: "escritorio", gesto: escena },
      ]);
    }
  });
});

describe("tensión del despacho", () => {
  const con = (cambios: Partial<Partida>): Partida => ({ ...empezar("duda"), ...cambios });

  it("la charla empieza con la luz normal", () => {
    expect(tensionDe(empezar("duda"), 0)).toBe(0);
    expect(tensionDe(empezar("acusa"), 0)).toBe(0);
  });

  it("se oscurece a medida que Norma confía menos, y se aclara si vuelve a confiar", () => {
    const niveles = [40, -20, -21, -49, -50, -90].map((confianza) => tensionDe(con({ confianza }), 3));
    expect(niveles).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it("la última oportunidad es el momento más oscuro", () => {
    let partida = empezar("duda");
    let tension: ReturnType<typeof tensionDe> = 0;
    const recorrido = [];
    while (partida.oportunidad === "sin_usar") {
      partida = jugar(partida, { ...LECTURA_VACIA, niegaDiscusion: true }).partida;
      tension = tensionDe(partida, tension);
      recorrido.push(tension);
    }
    expect(recorrido).toEqual([2, 3]);
  });

  it("acusar a Bruno no oscurece: sería una pista", () => {
    const antes = empezar("duda");
    const { partida } = jugar(antes, { ...LECTURA_VACIA, sobreBruno: "lo_culpa" });
    expect(partida.confirmando).toBe(true);
    expect(tensionDe(partida, 0)).toBe(0);
  });

  it("no adelanta cómo termina, salvo que Norma corte la charla", () => {
    const [, { partida }] = hastaElFinal();
    expect(tensionDe(partida, 1)).toBe(1);
    const insulto = jugar(empezar("duda"), { ...LECTURA_VACIA, insulto: "norma" }).partida;
    expect(tensionDe(insulto, 0)).toBe(3);
  });
});

describe("indicadores", () => {
  it("cambian de tono según el valor, con una zona neutra alrededor del cero", () => {
    expect([-100, -21, -20, 0, 20, 21, 100].map(tonoDelValor)).toEqual([
      "negativo",
      "negativo",
      "neutro",
      "neutro",
      "neutro",
      "positivo",
      "positivo",
    ]);
    expect([-5, 0, 5].map(tonoDelCambio)).toEqual(["negativo", "neutro", "positivo"]);
  });

  it("el cambio también se dice con palabras", () => {
    expect(describir("norma", 10)).toBe("Norma confía más un poco");
    expect(describir("norma", -30)).toBe("Norma confía menos");
    expect(describir("bruno", 50)).toBe("Bruno se acerca mucho");
    expect(describir("bruno", 0)).toBe("Bruno sigue igual");
  });

  it("muestran el valor de la partida y cuánto se movió", () => {
    const antes = empezar("duda");
    const turno = jugar(antes, lecturaSugerida("inicio_manos_en_mi_hoja"));
    const { confianza, amistad } = reaccionDe(antes, turno)!.medidas;
    expect(confianza).toEqual({
      valor: turno.partida.confianza,
      cambio: turno.partida.confianza - antes.confianza,
    });
    expect(amistad).toEqual({ valor: turno.partida.amistad, cambio: turno.partida.amistad - antes.amistad });
  });

  it("no adelantan los números del final", () => {
    const [antes, turno] = hastaElFinal();
    const { confianza, amistad } = reaccionDe(antes, turno)!.medidas;
    expect([confianza.valor, amistad.valor]).not.toEqual([turno.partida.confianza, turno.partida.amistad]);
    expect(confianza.valor).toBe(antes.confianza + confianza.cambio);
    expect(amistad.valor).toBe(antes.amistad + amistad.cambio);
  });
});

// Acusa a Bruno y lo confirma: es la partida más corta.
function hastaElFinal(): [Partida, Turno] {
  let antes = empezar("acusa");
  let turno = jugar(antes, lecturaSugerida("inicio_fue_bruno"));
  while (!turno.partida.final) {
    antes = turno.partida;
    turno = jugar(antes, lecturaSugerida("confirmar_si"));
  }
  return [antes, turno];
}

describe("guion", () => {
  const respondida = jugar(empezar("duda"), lecturaSugerida("inicio_manos_en_mi_hoja"));

  it("a una respuesta sugerida le agrega la pregunta siguiente", () => {
    expect(contar(respondida.sucesos, "duda", "Mirá vos.", true)).toEqual([
      { de: "norma", texto: `Mirá vos. ${charla.preguntas.manos}` },
    ]);
  });

  it("a la respuesta de la IA no le agrega nada: ya trae su pregunta", () => {
    expect(contar(respondida.sucesos, "duda", "Mirá vos. ¿Y esas manos?", false)).toEqual([
      { de: "norma", texto: "Mirá vos. ¿Y esas manos?" },
    ]);
  });

  it("cuando acusa, vale la frase fija y no lo que haya dicho la IA", () => {
    const antes = empezar("acusa");
    const turno = jugar(antes, lecturaSugerida("inicio_fue_bruno"));
    const paginas = contar(turno.sucesos, "acusa", "Otra cosa.", false);
    expect(paginas[0]).toEqual({ de: "norma", texto: charla.frasesDeNorma.segura });
    expect(JSON.stringify(paginas)).not.toContain("Otra cosa");
    expect(reaccionDe(antes, turno)?.entendido).toBe(charla.hechos.lo_culpa);
  });
});

describe("páginas", () => {
  it("parte los textos largos sin cortar oraciones ni perder palabras", () => {
    const largo = [...charla.paraJugar.textos, ...charla.apertura].join(" ");
    const paginas = partir(largo, (texto) => texto.length <= 120);
    expect(paginas.length).toBeGreaterThan(1);
    expect(paginas.join(" ")).toBe(largo);
    for (const pagina of paginas) expect(pagina).toMatch(/[.!?»]$/);
  });

  it("no corta en las comillas ni en los puntos suspensivos", () => {
    expect(partir("Dice: «Es así. Listo». Y se va...", cortas)).toEqual(["Dice: «Es así. Listo».", "Y se va..."]);
    expect(partir("Sin punto final", cortas)).toEqual(["Sin punto final"]);
    expect(partir("", cortas)).toEqual([]);
  });

  it("una oración que no entra se corta en una coma o entre palabras", () => {
    expect(partir("Bruno entra, mira la hoja y se va.", cortas)).toEqual(["Bruno entra, mira la hoja", "y se va."]);
    expect(partir("Bruno entra al aula, mira la hoja y se va.", cortas)).toEqual([
      "Bruno entra al aula,",
      "mira la hoja y se va.",
    ]);
    expect(partir("Unapalabralarguísimaquenoentra", cortas)).toEqual(["Unapalabralarguísimaquenoentra"]);
  });

  it("la pregunta de Norma queda junto a las respuestas", () => {
    expect(hastaLaPregunta([{ de: "norma", texto: "Ajá. ¿Qué viste?" }])).toEqual({
      paginas: [],
      pregunta: { de: "norma", texto: "Ajá. ¿Qué viste?" },
    });
  });

  it("Norma nunca dice dos veces seguidas la misma pregunta, conteste lo que conteste Juli", () => {
    const preguntaDe = (texto: string) => texto.match(/¿[^¿?]*\?/g)?.at(-1) ?? null;
    let turnos = 0;
    // Todas las partidas que se pueden jugar con las respuestas sugeridas.
    const seguir = (partida: Partida, anterior: string | null) => {
      for (const id of opcionesDe(partida)) {
        const turno = jugar(partida, lecturaSugerida(id));
        const lineas = contar(turno.sucesos, partida.bruno, sugeridas[id].norma ?? "", true);
        const preguntas = lineas.flatMap(({ de, texto }) => (de === "norma" ? (preguntaDe(texto) ?? []) : []));
        turnos++;
        expect([anterior, ...preguntas].filter((pregunta, i, todas) => i > 0 && pregunta === todas[i - 1])).toEqual([]);
        if (turno.partida.final) continue;
        // Lo último que se lee es lo que hay que contestar.
        expect(lineas.at(-1)!.de).toBe("norma");
        seguir(turno.partida, preguntas.at(-1) ?? null);
      }
    };
    for (const bruno of ["duda", "acusa"] as const) seguir(empezar(bruno), null);
    expect(turnos).toBeGreaterThan(1000);
  });

  it("si después suena el timbre, lo que pregunte la IA no se dice", () => {
    const evade = { ...LECTURA_VACIA, evade: true };
    const { sucesos } = jugar(jugar(empezar("duda"), evade).partida, evade);
    const dichas = (reaccion: string) => contar(sucesos, "duda", reaccion, false).filter(({ de }) => de === "norma");
    expect(dichas("Eso no me dice nada. ¿Qué hiciste con la hoja?").map(({ texto }) => texto)).toEqual([
      "Eso no me dice nada.",
      charla.frasesDeNorma.ultima_pregunta,
    ]);
    // Si solo preguntó, la silueta de Bruno se mueve con la última pregunta.
    expect(dichas("Entonces, ¿qué hiciste con la hoja?")).toEqual([
      expect.objectContaining({ texto: charla.frasesDeNorma.ultima_pregunta, silueta: "duda" }),
    ]);
  });

  it("si un mensaje no llega, la pregunta queda a la vista y Norma no la dice otra vez", () => {
    expect(yaPreguntado({ de: "norma", texto: "Ajá. ¿Qué viste?", silueta: "acusa", suena: [] })).toEqual({
      de: "norma",
      texto: "¿Qué viste?",
      yaDicha: true,
    });
    expect(yaPreguntado({ de: "norma", texto: charla.apertura[2] }).texto).toBe(charla.apertura[2]);
  });
});

it("los puntos se muestran en porcentaje, y los cambios llevan su signo", () => {
  expect([-100, -20, 0, 10, 100].map(porcentaje)).toEqual(["0%", "40%", "50%", "55%", "100%"]);
  expect([30, 0, -10].map(movimiento)).toEqual(["+15", "=", "-5"]);
});
