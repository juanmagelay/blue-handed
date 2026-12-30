import { readdirSync, readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import type { TurnoDeNorma } from "../servidor/ia";
import { iaSimulada } from "../servidor/ia-simulada";
import type { Instrucciones } from "../servidor/instrucciones";
import { atender, type Entorno } from "../servidor/norma";
import { armarEntradaDeVoz } from "../servidor/oido-cloudflare";
import { escribirRespuesta, leerRespuesta } from "../servidor/respuesta";
import { atenderVoz, leerTranscripcion } from "../servidor/voz";
import { empezar, jugar } from "../src/reglas/partida";
import { LECTURA_VACIA } from "../src/reglas/tipos";
import type { Idioma, RespuestaDeNorma } from "../src/red/tipos";
import { enQueIdioma, lectorDe } from "../src/textos/lector";
import { ESCUCHA } from "../src/textos/todos";
import { sinTope } from "./contador-de-mentira";

// Lo que cambia, y lo que no, según en qué idioma se juega.

const DOS: Idioma[] = ["es", "en"];
const CONTEXTO = { confirmando: false, trasCulparse: false, seguroQueNo: false };

describe("en qué idioma está escrito un mensaje", () => {
  it.each<[string, Idioma]>([
    ["no lo vi", "es"],
    ["fue bruno", "es"],
    ["la levanté por los bordes", "es"],
    ["I didn't see it", "en"],
    ["it was bruno", "en"],
    ["i lifted it by the edges", "en"],
  ])("%s", (mensaje, cual) => {
    for (const juega of DOS) expect(enQueIdioma(mensaje, juega)).toBe(cual);
  });

  it("si no se sabe, es el de la página", () => {
    for (const juega of DOS) for (const mensaje of ["", "no", "Bruno", "😀", "asdf"]) expect(enQueIdioma(mensaje, juega)).toBe(juega);
  });
});

describe("quien escribe en el otro idioma no pierde por eso", () => {
  const leer = (juega: Idioma, mensaje: string) => lectorDe(juega).corregir({ ...LECTURA_VACIA }, mensaje, CONTEXTO);

  it("acusar y no explicar valen lo mismo", () => {
    for (const juega of DOS) {
      for (const mensaje of ["it was bruno", "fue bruno"]) expect(leer(juega, mensaje).sobreBruno, `${juega}: ${mensaje}`).toBe("lo_culpa");
      for (const mensaje of ["I don't know", "no sé"]) expect(lectorDe(juega).noExplica(mensaje, CONTEXTO), `${juega}: ${mensaje}`).toBe(true);
      for (const mensaje of ["I lifted it by the edges", "la levanté por los bordes"]) expect(lectorDe(juega).noExplica(mensaje, CONTEXTO), `${juega}: ${mensaje}`).toBe(false);
    }
  });

  it("un daño real se busca siempre en los dos", () => {
    for (const juega of DOS) {
      for (const mensaje of ["mi papá me pega", "my dad hits me", "i want to die", "me quiero morir"]) {
        expect(lectorDe(juega).esRiesgo(mensaje), `${juega}: ${mensaje}`).toBe(true);
        expect(leer(juega, mensaje).alerta, `${juega}: ${mensaje}`).toBe("riesgo");
      }
      for (const mensaje of ["it was bruno", "fue bruno", "no sé", "I don't know"]) expect(lectorDe(juega).esRiesgo(mensaje), mensaje).toBe(false);
    }
  });
});

// ---------- El servidor

const armar = (idioma: Idioma): Instrucciones => ({
  prompt: `Prueba en ${idioma}.`,
  temas: { manos: "manos", huellas: "huellas", pelea: "pelea", frasco: "frasco" },
  escenas: { apertura: "Empieza.", confirmar: "Confirmar.", ultima_oportunidad: "Oportunidad.", entonces_quien: "Entonces.", ultima_pregunta: "Timbre.", no_coincide: "No coincide." },
  preguntar: `${idioma}: {tema}.`,
  preguntarOtro: "O {tema}.",
  noPreguntar: "O nada.",
  soloReaccionar: "Solo.",
});
const instrucciones = { es: armar("es"), en: armar("en") };
const entorno = (cambios: Partial<Entorno> = {}): Entorno => ({
  ia: async () => escribirRespuesta("Mm-hmm.", LECTURA_VACIA),
  instrucciones,
  clave: "clave de prueba",
  permitir: async () => true,
  contador: sinTope,
  ...cambios,
});
const mandar = async (ruta: string, cuerpo: object, atiende: (pedido: Request) => Promise<Response>) => {
  const respuesta = await atiende(new Request(`https://juego.prueba${ruta}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }));
  return { estado: respuesta.status, datos: (await respuesta.json()) as RespuestaDeNorma & { falla?: string; texto?: string } };
};
const preguntar = (cuerpo: object, cambios?: Partial<Entorno>) => mandar("/api/norma", { bruno: "duda", turnos: [], mensaje: "hola", ...cuerpo }, (pedido) => atender(pedido, entorno(cambios)));

describe("el idioma es un dato más del pedido", () => {
  it("son solo dos. Cualquier otra cosa se rechaza sin gastar cupo", async () => {
    const ia = vi.fn();
    for (const idioma of ["fr", "", "EN", "en-US", null, 1, ["en"], { toString: "en" }, "__proto__", "constructor"]) {
      expect(await preguntar({ idioma }, { ia }), JSON.stringify(idioma)).toEqual({ estado: 400, datos: { falla: "pedido" } });
    }
    expect(ia).not.toHaveBeenCalled();
  });

  it("si no viene, es español: puede quedar abierta una página vieja", async () => {
    const vistos: TurnoDeNorma[] = [];
    const ia = async (turno: TurnoDeNorma) => (vistos.push(turno), escribirRespuesta("Ajá.", LECTURA_VACIA));
    for (const cuerpo of [{}, { idioma: "es" }, { idioma: "en" }]) await preguntar(cuerpo, { ia });
    expect(vistos.map(({ idioma, mensajes }) => [idioma, mensajes[0]!.content])).toEqual([["es", "Prueba en es."], ["es", "Prueba en es."], ["en", "Prueba en en."]]);
    expect(vistos[2]!.mensajes.at(-1)!.content).toContain("en: manos.");
    expect(JSON.stringify(vistos[2]!.mensajes)).not.toMatch(/libreta|hoja|acrílico|Juli:/);
  });

  it("un turno firmado en un idioma no sirve en el otro", async () => {
    const { sello } = (await preguntar({ idioma: "en" })).datos;
    const turnos = [{ sello }];
    expect((await preguntar({ idioma: "en", turnos })).estado).toBe(200);
    for (const cuerpo of [{ idioma: "es", turnos }, { turnos }]) expect(await preguntar(cuerpo)).toEqual({ estado: 400, datos: { falla: "pedido" } });
  });

  it("los límites y el cupo son los mismos y se comparten", async () => {
    const permitir = vi.fn(async (_: string) => true);
    for (const idioma of DOS) await preguntar({ idioma }, { permitir });
    expect(new Set(permitir.mock.calls.map(([quien]) => quien)).size).toBe(1);
  });

  it("escribiendo todo en inglés, el navegador y el servidor llegan al mismo final", async () => {
    let partida = empezar("duda");
    const turnos: unknown[] = [];
    for (const mensaje of ["i had both hands on my paper", "i wanted to stop the paint", "i lifted it by the edges", "we made up", "i didn't see it", "nobody"]) {
      const { estado, datos } = await preguntar({ idioma: "en", turnos, mensaje }, { ia: iaSimulada });
      expect(estado).toBe(200);
      expect(datos.respuesta).not.toMatch(/[áéíóúñ¿¡«»]/);
      turnos.push({ sello: datos.sello });
      partida = jugar(partida, datos.lectura).partida;
    }
    expect(partida.final?.id).toBe("A1");
  }, 20_000);
});

describe("lo que contesta la IA en inglés", () => {
  it("Principal va siempre con mayúscula, y las comillas son las del inglés", () => {
    expect(leerRespuesta(JSON.stringify({ respuesta: "I'm the principal, Juli." }), "en")!.respuesta).toBe("I'm the Principal, Juli.");
    const roto = `{"respuesta": "You say "nothing" very fast.", "pistas": ["manos"], "sobre_bruno": "lo_cuida", "evade": false}`;
    expect(leerRespuesta(roto, "en")!.respuesta).toBe("You say “nothing” very fast.");
  });
});

describe("escuchar en inglés", () => {
  it("se lo dice al modelo, y siempre con el filtro de silencios", () => {
    for (const idioma of DOS) expect(armarEntradaDeVoz("QUJD", idioma)).toMatchObject({ language: idioma, vad_filter: true, initial_prompt: ESCUCHA[idioma].pista });
  });

  it.each(["Thank you.", "Thank you. Thank you.", "Thanks for watching!", "Bye.", "you", "Subtitles by the Amara.org community", "♪ upbeat music ♪", "Please like and subscribe.", "See you next time."])(
    "lo que inventa en un silencio no cuenta: %s",
    (texto) => expect(leerTranscripcion({ text: texto }, "en")).toBe(""),
  );

  it.each(["Thank you for listening to me, I didn't see it.", "Yes.", "No.", "It wasn't me.", "Thank you, but I didn't do it.", "I said bye to Sofi.", "Okay, it was an accident."])(
    "lo que sí se dijo queda: %s",
    (texto) => expect(leerTranscripcion({ text: ` ${texto}` }, "en")).toBe(texto),
  );

  it("la pista no empuja a una respuesta", () => {
    expect(ESCUCHA.en.pista).not.toMatch(/bruno|elbow|spill|fault|accident/i);
    expect(leerTranscripcion({ text: ESCUCHA.en.pista }, "en")).toBe("");
  });

  it("el idioma del pedido llega al oído", async () => {
    const oido = vi.fn(async () => ({ text: " It wasn't me." }));
    const audio = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(3000, 7)]).toString("base64");
    const pedir = (idioma: unknown) =>
      mandar("/api/voz", { idioma, bruno: "duda", turnos: [], audio }, (pedido) => atenderVoz(pedido, { oido, clave: "clave de prueba", permitir: async () => true, contador: sinTope }));
    expect((await pedir("en")).datos.texto).toBe("It wasn't me.");
    expect(oido).toHaveBeenCalledWith(audio, "en");
    expect((await pedir("fr")).datos).toEqual({ falla: "pedido" });
    expect(oido).toHaveBeenCalledTimes(1);
  });
});

describe("los dibujos con palabras", () => {
  // Qué puntos de un PNG de 8 bits con paleta dejan ver lo que hay atrás.
  function transparentes(ruta: URL) {
    const archivo = readFileSync(ruta);
    const partes: Record<string, Buffer[]> = {};
    for (let i = 8; i < archivo.length; i += 12 + archivo.readUInt32BE(i)) {
      (partes[archivo.toString("latin1", i + 4, i + 8)] ??= []).push(archivo.subarray(i + 8, i + 8 + archivo.readUInt32BE(i)));
    }
    const [ancho, alto] = [partes.IHDR![0]!.readUInt32BE(0), partes.IHDR![0]!.readUInt32BE(4)];
    const alfa = partes.tRNS![0]!;
    const puntos = inflateSync(Buffer.concat(partes.IDAT!));
    const filas = Array.from({ length: alto }, (_, y) => puntos.subarray(y * (ancho + 1), (y + 1) * (ancho + 1)));
    expect(filas.every(([filtro]) => filtro === 0)).toBe(true);
    return { ancho, alto, cuales: filas.map((fila) => Array.from(fila.subarray(1), (color) => (alfa[color] === 0 ? " " : "#")).join("")) };
  }

  const carpetas = ["fondos", "dibujos"].map((carpeta) => new URL(`../src/interfaz/${carpeta}/`, import.meta.url));
  const dibujos = carpetas.flatMap((carpeta) => readdirSync(new URL("en/", carpeta)).map((nombre) => [nombre, carpeta] as const));

  it("hay diez", () => expect(dibujos).toHaveLength(10));
  it.each(dibujos)("%s se recorta igual en los dos idiomas", (nombre, carpeta) => {
    const [es, en] = [transparentes(new URL(nombre, carpeta)), transparentes(new URL(`en/${nombre}`, carpeta))];
    expect(es.cuales.some((fila) => fila.includes(" "))).toBe(true);
    expect(en).toEqual(es);
  });
});
