import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { tiempoDeHabla } from "../src/interfaz/guion";
import { charla } from "../src/textos";
import { fuentes, instalar, loQueSeOye, reloj } from "./audio-de-mentira";
import { enEspanol } from "./en-espanol";

// Las voces en el juego, con los audios de verdad, sin parlantes y con un reloj que se adelanta a mano.

const NORMA = charla.apertura[1];
const [PRIMERA, SEGUNDA] = NORMA.split(/(?<=\.) /) as [string, string];

let audio: typeof import("../src/interfaz/audio");
let voces: typeof import("../src/interfaz/voces");
let locucion: typeof import("../src/interfaz/locucion");
let sonido: import("../src/interfaz/sonido").Sonido;
let vivo: typeof import("../src/interfaz/voz-de-norma");
let cuadros: (() => void)[] = [];
let quieto = false;
let conexion = true;
let bocas: boolean[] = [];
let taller: { recibe: unknown[]; contesta(entrega: unknown): void } | null = null;

// Deja pasar el tiempo, de a 20 cuadros por segundo.
const pasar = async (segundos: number, conSonido = true) => {
  for (let i = 0; i < Math.round(segundos * 20); i++) {
    hora += 50;
    if (conSonido) reloj.ahora += 0.05;
    const ahora = cuadros;
    cuadros = [];
    for (const hacer of ahora) hacer();
    await Promise.resolve();
  }
};
let hora = 0;

// Las voces son las únicas que vienen de una lista de una sola pista y a 24000.
const deVoz = () => fuentes.filter((fuente) => (fuente.opciones.buffer as { sampleRate?: number } | undefined)?.sampleRate === 24000);
const suenanVoces = () => deVoz().filter((fuente) => fuente.seOye(reloj.ahora + 0.12) > 0.01).length;
const silabas = () => fuentes.filter((fuente) => !fuente.opciones.buffer).length;

const empezar = (texto: string, quien: "norma" | "juli" = "norma") => {
  const letras: number[] = [];
  const una = locucion.crearLocucion(quien, texto, sonido, (boca) => bocas.push(boca));
  return { letras, van: () => letras.at(-1) ?? 0, decir: (parte: string) => una.decir(parte, (n) => letras.push(n)), cortar: una.cortar };
};
const listo = async (promesa: Promise<void>) => {
  let si = false;
  void promesa.then(() => (si = true));
  for (let i = 0; i < 5; i++) await Promise.resolve();
  return si;
};

beforeEach(async () => {
  vi.resetModules();
  await enEspanol();
  instalar();
  fuentes.length = 0;
  Object.assign(reloj, { ahora: 0, anda: false });
  [cuadros, bocas, hora, quieto, conexion, taller] = [[], [], 0, false, true, null];
  vi.stubGlobal("performance", { now: () => hora });
  vi.stubGlobal("requestAnimationFrame", (hacer: () => void) => cuadros.push(hacer));
  vi.stubGlobal("document", { hidden: false });
  vi.stubGlobal("window", { matchMedia: () => ({ matches: quieto }) });
  vi.stubGlobal("navigator", {});
  vi.stubGlobal("fetch", async (direccion: string) => {
    if (!conexion) throw new Error("Sin conexión.");
    const datos = readFileSync(new URL(`../src/voz/grabadas/${direccion.split("/").at(-1)!.split("?")[0]}`, import.meta.url));
    return { ok: true, arrayBuffer: async () => datos.buffer.slice(datos.byteOffset, datos.byteOffset + datos.length) };
  });
  vi.stubGlobal(
    "Worker",
    class {
      recibe: unknown[] = [];
      private oyen: ((evento: { data: unknown }) => void)[] = [];
      addEventListener(tipo: string, hacer: (evento: { data: unknown }) => void) {
        if (tipo === "message") this.oyen.push(hacer);
        taller = this as unknown as typeof taller;
      }
      postMessage(encargo: unknown) {
        this.recibe.push(encargo);
      }
      terminate() {}
      contesta(data: unknown) {
        for (const hacer of this.oyen) hacer({ data });
      }
    },
  );
  audio = await import("../src/interfaz/audio");
  voces = await import("../src/interfaz/voces");
  vivo = await import("../src/interfaz/voz-de-norma");
  voces.usarVoces((await import("../src/voz/es/voces")).voces);
  locucion = await import("../src/interfaz/locucion");
  sonido = (await import("../src/interfaz/sonido")).crearSonido();
  audio.despertar();
});

const traer = async () => {
  voces.traerVoces("despacho", "pasillo", "final");
  await vi.waitFor(() => expect(voces.grabada("sofi: Es mentira.")).not.toBeNull());
};

describe("mientras alguien habla con su voz", () => {
  it("el texto se escribe y la boca se mueve lo que dura el audio", async () => {
    await traer();
    const dura = voces.grabada(`norma: ${SEGUNDA}`)!.habla[1];
    const norma = empezar(SEGUNDA);
    const { escrita, dicha } = norma.decir(SEGUNDA);
    await pasar(dura / 2);
    expect(norma.van() / SEGUNDA.length).toBeCloseTo(0.5, 1);
    expect(silabas()).toBe(0);
    expect(bocas.at(-1)).toBe(true);
    expect(await listo(escrita)).toBe(false);
    await pasar(dura / 2 + 0.1);
    expect(norma.van()).toBe(SEGUNDA.length);
    expect(await listo(escrita)).toBe(true);
    expect(bocas.at(-1)).toBe(false);
    await pasar(0.6);
    expect(await listo(dicha)).toBe(true);
  });

  it("dice una oración después de la otra", async () => {
    await traer();
    empezar(NORMA).decir(NORMA);
    expect(deVoz()).toHaveLength(1);
    await pasar(voces.grabada(`norma: ${PRIMERA}`)!.lista.duration + 0.4);
    expect(deVoz()).toHaveLength(2);
    expect(suenanVoces()).toBe(1);
  });

  it("el primer toque completa el texto sin cortar la voz", async () => {
    await traer();
    const norma = empezar(NORMA);
    const { escrita, dicha, completar } = norma.decir(NORMA);
    await pasar(0.5);
    completar();
    expect(norma.van()).toBe(NORMA.length);
    expect(await listo(escrita)).toBe(true);
    expect(suenanVoces()).toBe(1);
    // Y la segunda oración también se dice.
    await pasar(3);
    expect(deVoz()).toHaveLength(2);
    expect(await listo(dicha)).toBe(false);
  });

  it("si la oración sigue en otra página, la voz sigue de largo", async () => {
    await traer();
    const corte = SEGUNDA.indexOf(" lo mando");
    const [una, otra] = [SEGUNDA.slice(0, corte), SEGUNDA.slice(corte + 1)];
    const norma = empezar(SEGUNDA);
    norma.decir(una).completar();
    await pasar(0.3);
    const { escrita } = norma.decir(otra);
    // Quien lee más rápido que la voz no la espera.
    await pasar(tiempoDeHabla(otra) / 1000 + 0.1);
    expect(await listo(escrita)).toBe(true);
    expect(norma.van()).toBe(otra.length);
    expect(deVoz()).toHaveLength(1);
    expect(suenanVoces()).toBe(1);
  });

  it("si la voz ya terminó de decirla, en la otra página no se repite", async () => {
    await traer();
    const corte = SEGUNDA.indexOf(" lo mando");
    const norma = empezar(SEGUNDA);
    norma.decir(SEGUNDA.slice(0, corte));
    await pasar(5);
    const { escrita, dicha } = norma.decir(SEGUNDA.slice(corte + 1));
    expect(await listo(escrita)).toBe(true);
    expect(await listo(dicha)).toBe(true);
    expect(suenanVoces() + silabas()).toBe(0);
  });

  it("si la otra página empieza con otra oración, la de antes se corta", async () => {
    await traer();
    const norma = empezar(NORMA);
    norma.decir(PRIMERA).completar();
    await pasar(0.3);
    norma.decir(SEGUNDA);
    await pasar(0.2);
    expect(deVoz()).toHaveLength(2);
    expect(suenanVoces()).toBe(1);
  });

  it("al cortarla no queda nada sonando y la boca se cierra", async () => {
    await traer();
    const norma = empezar(NORMA);
    norma.decir(NORMA);
    await pasar(0.5);
    norma.cortar();
    await pasar(0.3);
    expect(suenanVoces()).toBe(0);
    expect(bocas.at(-1)).toBe(false);
    expect(cuadros).toHaveLength(0);
  });

  it("lo de fondo baja mientras habla, y vuelve cuando se calla o la cortan", async () => {
    await traer();
    const { fondo } = audio.losParlantes()! as unknown as { fondo: { gain: { en(t: number): number } } };
    const cuanto = () => fondo.gain.en(reloj.ahora);
    const norma = empezar(SEGUNDA);
    norma.decir(SEGUNDA);
    const dura = voces.grabada(`norma: ${SEGUNDA}`)!.lista.duration;
    await pasar(dura - 0.2);
    expect(cuanto()).toBeCloseTo(0.5, 1);
    await pasar(1.5);
    expect(cuanto()).toBeCloseTo(1, 1);
    const otra = empezar(SEGUNDA);
    otra.decir(SEGUNDA);
    await pasar(0.5);
    expect(cuanto()).toBeCloseTo(0.5, 1);
    otra.cortar();
    await pasar(1);
    expect(cuanto()).toBeCloseTo(1, 1);
  });

  it("con menos movimiento, el texto aparece entero y la voz se oye igual", async () => {
    await traer();
    quieto = true;
    const norma = empezar(NORMA);
    const { escrita } = norma.decir(NORMA);
    expect(norma.letras).toEqual([NORMA.length]);
    expect(await listo(escrita)).toBe(true);
    await pasar(0.1);
    expect(suenanVoces()).toBe(1);
  });
});

describe("nada espera a la voz", () => {
  const seLeeIgual = async (texto = NORMA) => {
    const norma = empezar(texto);
    const { escrita, dicha } = norma.decir(texto);
    await pasar(tiempoDeHabla(texto) / 2000);
    expect(norma.van() / texto.length).toBeCloseTo(0.5, 1);
    await pasar(tiempoDeHabla(texto) / 2000 + 0.1);
    expect(await listo(escrita)).toBe(true);
    expect(await listo(dicha)).toBe(true);
    expect(deVoz()).toHaveLength(0);
  };

  it("si no llegó, suenan las sílabas y se escribe al ritmo de siempre", async () => {
    await seLeeIgual();
    expect(silabas()).toBeGreaterThan(5);
  });

  it("si no hay conexión, se vuelve a pedir cuando hace falta", async () => {
    conexion = false;
    voces.traerVoces("despacho");
    await new Promise((sigue) => setTimeout(sigue));
    await seLeeIgual();
    conexion = true;
    await traer();
    expect(voces.vozDe({ quien: "norma", oracion: PRIMERA })).not.toBeNull();
  });

  it("con el parlante apagado, se escribe al ritmo de lectura", async () => {
    await traer();
    audio.callar(true);
    await seLeeIgual();
  });

  it("si apagan el parlante en la mitad, la voz se corta y el texto termina de escribirse", async () => {
    await traer();
    const norma = empezar(NORMA);
    const { escrita } = norma.decir(NORMA);
    await pasar(1);
    audio.callar(true);
    await pasar(0.2);
    expect(suenanVoces()).toBe(0);
    await pasar(4);
    expect(await listo(escrita)).toBe(true);
    expect(norma.letras).toEqual(norma.letras.toSorted((a, b) => a - b));
  });

  it("si algo frena el sonido del aparato, el texto sigue", async () => {
    await traer();
    const norma = empezar(NORMA);
    const { escrita } = norma.decir(NORMA);
    await pasar(0.5);
    await pasar(6, false);
    expect(await listo(escrita)).toBe(true);
  });

  it("al volver de otra pestaña, la voz sigue donde estaba", async () => {
    await traer();
    const norma = empezar(NORMA);
    norma.decir(NORMA);
    await pasar(1);
    // El sonido tarda un instante más que la pantalla en volver.
    reloj.anda = false;
    await pasar(0.3, false);
    reloj.anda = true;
    await pasar(1);
    expect(suenanVoces()).toBe(1);
    expect(silabas()).toBe(0);
  });

  it("con el juego detenido no habla nadie", async () => {
    await traer();
    audio.silenciar(true);
    empezar(NORMA).decir(NORMA);
    await pasar(1);
    for (let t = 0; t < 5; t += 0.1) expect(loQueSeOye(reloj.ahora + t)).toBeLessThan(0.0001);
    expect(deVoz()).toHaveLength(0);
  });
});

describe("Juli", () => {
  it("puede decir las sugeridas solo si la voz ya está", async () => {
    expect(locucion.puedeDecir("juli", "Fui yo. Escríbalo en mi libreta.")).toBe(false);
    await traer();
    expect(locucion.puedeDecir("juli", "Fui yo. Escríbalo en mi libreta.")).toBe(true);
    // Lo que escribe quien juega no lo dice nadie.
    expect(locucion.puedeDecir("juli", "Fue sin querer.")).toBe(false);
    audio.callar(true);
    expect(locucion.puedeDecir("juli", "Fui yo. Escríbalo en mi libreta.")).toBe(false);
  });
});

describe("lo que Norma inventa en el momento", () => {
  const NUEVA = "Contame eso de nuevo.";
  const OTRA = "¿Dónde estaba el frasco?";
  const conLaVoz = async () => {
    const baja = vivo.bajarLaVoz();
    await vi.waitFor(() => expect(taller?.recibe).toHaveLength(1));
    taller!.contesta({ tipo: "lista" });
    await baja;
  };
  const entregar = (oracion: string, segundos = 2) =>
    taller!.contesta({ tipo: "dicha", oracion, sonido: { onda: new Float32Array(segundos * 24000), habla: [0.1, segundos - 0.1] } });

  it("si todavía no llegó, son sílabas, y se baja para la próxima", async () => {
    empezar(NUEVA).decir(NUEVA);
    await pasar(1);
    expect(silabas()).toBeGreaterThan(0);
    await vi.waitFor(() => expect(taller?.recibe).toHaveLength(1));
  });

  it("con el parlante apagado no se baja", async () => {
    audio.callar(true);
    await vivo.bajarLaVoz();
    expect(taller).toBeNull();
    audio.callar(false);
    await conLaVoz();
  });

  it("se prepara todo junto, y nunca lo que ya está grabado", async () => {
    await traer();
    await conLaVoz();
    locucion.prepararVoz("norma", `${NUEVA} ${OTRA} Que pase Bruno.`);
    expect(taller!.recibe.slice(1)).toEqual([
      { tipo: "decir", oracion: NUEVA },
      { tipo: "decir", oracion: OTRA },
    ]);
  });

  it("espera un poco a la voz, y si llega habla", async () => {
    await conLaVoz();
    const norma = empezar(NUEVA);
    norma.decir(NUEVA);
    await pasar(0.6);
    expect(norma.van()).toBe(0);
    expect(bocas.at(-1)).toBe(false);
    entregar(NUEVA);
    await pasar(1);
    expect(suenanVoces()).toBe(1);
    expect(silabas()).toBe(0);
    expect(norma.van()).toBeGreaterThan(5);
  });

  it("si tarda más de un segundo o falla, sigue con sílabas", async () => {
    await conLaVoz();
    const norma = empezar(NUEVA);
    const { escrita } = norma.decir(NUEVA);
    await pasar(2);
    expect(await listo(escrita)).toBe(true);
    expect(silabas()).toBeGreaterThan(0);

    taller!.contesta({ tipo: "dicha", oracion: OTRA, sonido: null });
    const despues = empezar(OTRA);
    despues.decir(OTRA);
    await pasar(0.3);
    expect(despues.van()).toBeGreaterThan(0);
  });

  it("mientras se espera, un toque muestra el texto", async () => {
    await conLaVoz();
    const norma = empezar(NUEVA);
    const { completar } = norma.decir(NUEVA);
    await pasar(0.2);
    completar();
    expect(norma.van()).toBe(NUEVA.length);
  });

  it("si no se puede bajar, se vuelve a pedir cuando hace falta", async () => {
    conexion = false;
    await vivo.bajarLaVoz();
    expect(vivo.enVivo(NUEVA)).toBeNull();
    await new Promise((sigue) => setTimeout(sigue));
    expect(taller).toBeNull();
    conexion = true;
    await conLaVoz();
    expect(vivo.enVivo(NUEVA)).toBe("en camino");
  });

  it("si el navegador no puede con ella, no se baja otra vez", async () => {
    const baja = vivo.bajarLaVoz();
    await vi.waitFor(() => expect(taller?.recibe).toHaveLength(1));
    taller!.contesta({ tipo: "falla" });
    await baja;
    taller = null;
    expect(vivo.enVivo(NUEVA)).toBeNull();
    await new Promise((sigue) => setTimeout(sigue, 50));
    expect(taller).toBeNull();
  });
});

describe("el teléfono en silencio", () => {
  const conSesion = async (sesion: object) => {
    vi.resetModules();
    vi.stubGlobal("navigator", { audioSession: sesion });
    return import("../src/interfaz/audio");
  };

  it("avisa que el sonido es lo principal, como un video, recién al despertar", async () => {
    const sesion = { type: "auto" };
    const { callar, despertar } = await conSesion(sesion);
    expect(sesion.type).toBe("auto");
    despertar();
    expect(sesion.type).toBe("playback");
    // Con el parlante apagado, deja sonar la música de otra app.
    callar(true);
    expect(sesion.type).toBe("ambient");
    callar(false);
    expect(sesion.type).toBe("playback");
  });

  it("si el parlante ya estaba apagado, no corta nada al despertar", async () => {
    const sesion = { type: "auto" };
    const { callar, despertar } = await conSesion(sesion);
    callar(true);
    expect(sesion.type).toBe("auto");
    despertar();
    expect(sesion.type).toBe("ambient");
  });

  it("si el navegador no deja, el sonido anda igual", async () => {
    const { despertar, losParlantes } = await conSesion({
      set type(_: string) {
        throw new Error("No.");
      },
    });
    expect(despertar).not.toThrow();
    expect(losParlantes()).not.toBeNull();
  });
});
