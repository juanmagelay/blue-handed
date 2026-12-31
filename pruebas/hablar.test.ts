import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AlContestar, Oir } from "../src/interfaz/campo";
import { LARGO_MENSAJE, PESO_DE_VOZ, SEGUNDOS_DE_VOZ, type FallaDeVoz, type RespuestaDeVoz } from "../src/red/tipos";
import { interfaz } from "../src/textos";
import { enElMicrofono, fuentes, instalar, loQueSeOye, reloj } from "./audio-de-mentira";
import { enEspanol } from "./en-espanol";
import { pagina, ventana, type Elemento } from "./pantalla-de-mentira";
import { Grabadora, navegador, reiniciar, telefono } from "./telefono-de-mentira";

const { avisos, hablar, terminar } = interfaz.voz;

let audio: typeof import("../src/interfaz/audio");
let armar: typeof import("../src/interfaz/campo").crearCampo;
let respuesta: RespuestaDeVoz | { falla: FallaDeVoz };
let oir: ReturnType<typeof vi.fn<Oir>>;
let al: { [K in keyof AlContestar]: ReturnType<typeof vi.fn<AlContestar[K]>> };

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  await enEspanol();
  reiniciar();
  instalar();
  fuentes.length = 0;
  reloj.anda = false;
  // Habla alguien, a un volumen normal.
  Object.assign(enElMicrofono, { fuerza: 0.08, midiendo: 0 });
  Object.assign(pagina, { hidden: false, activeElement: null });
  ventana.conDedo = false;
  for (const donde of [pagina, ventana]) donde.olvidar();
  for (const [nombre, valor] of Object.entries({ document: pagina, window: ventana, navigator: navegador, MediaRecorder: Grabadora })) vi.stubGlobal(nombre, valor);
  audio = await import("../src/interfaz/audio");
  armar = (await import("../src/interfaz/campo")).crearCampo;
  // El primer toque del juego, y algo que suena sin parar.
  audio.despertar();
  const { contexto, fondo } = audio.losParlantes()!;
  const musica = new AudioBufferSourceNode(contexto, { loop: true });
  musica.connect(fondo);
  musica.start(reloj.ahora);
  respuesta = { texto: "No fui yo.", cortado: false };
  oir = vi.fn<Oir>(async () => respuesta);
  al = { enviar: vi.fn(), hablar: vi.fn(), sinIa: vi.fn(), lugar: vi.fn(() => 100) };
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const calma = () => vi.advanceTimersByTimeAsync(0);
const pasan = async (segundos: number) => {
  reloj.ahora += segundos;
  await vi.advanceTimersByTimeAsync(segundos * 1000);
};
// Si suena algo un rato después.
const suena = () => loQueSeOye(reloj.ahora + 0.5) > 0.5;

function crearCampo(borrador = "", con: Oir | null = oir) {
  const campo = armar(borrador, con, al);
  const [renglon, estado, dicho] = campo.elementos as unknown as [Elemento, Elemento, Elemento];
  const [marco, enviar, boton, onda] = renglon.hijos as [Elemento, Elemento, Elemento, Elemento];
  const [entrada] = marco.hijos as [Elemento];
  return {
    campo,
    renglon,
    estado,
    dicho,
    marco,
    entrada,
    enviar,
    boton,
    onda,
    // Las barras que ya se llenaron, con su alto.
    barras: () => (onda.hijos as Elemento[]).filter(({ clases }) => clases.includes("dicha")).map(({ style }) => parseInt(style.height!)),
    tocar: async () => {
      // Cualquier toque despierta el sonido, y va antes que el botón.
      audio.despertar();
      boton.avisar("click");
      await calma();
    },
    seLee: () => (estado.hijos as Elemento[]).filter(({ clases }) => clases.includes("visible")).map(({ textContent }) => textContent),
    dibujo: () => boton.getAttribute("data-dibujo"),
  };
}
type Prueba = ReturnType<typeof crearCampo>;

describe("contestar hablando", () => {
  it("un toque empieza, otro termina, y lo que se dijo queda escrito sin mandarse", async () => {
    const p = crearCampo();
    expect([p.dibujo(), p.seLee(), p.boton.getAttribute("aria-label")]).toEqual(["listo", [avisos.listo], hablar]);
    await p.tocar();
    expect([p.dibujo(), p.seLee(), p.boton.getAttribute("aria-label")]).toEqual(["escuchando", [avisos.escuchando], terminar]);
    await pasan(2);
    let contestar = (_: RespuestaDeVoz) => {};
    oir.mockImplementation(() => new Promise((listo) => (contestar = listo)));
    await p.tocar();
    expect([p.dibujo(), p.seLee()]).toEqual(["pasando", [avisos.pasando]]);
    p.entrada.scrollTop = 99;
    contestar({ texto: "No fui yo.", cortado: false });
    await calma();
    expect([p.dibujo(), p.seLee()]).toEqual(["listo", [avisos.leelo]]);
    expect(p.entrada.value).toBe("No fui yo.");
    // El campo crece para que se pueda leer entero, desde el principio.
    expect([p.marco.getAttribute("data-texto"), p.entrada.scrollTop]).toEqual(["No fui yo.", 0]);
    expect(al.enviar).not.toHaveBeenCalled();
    // Recién se manda cuando quien juega quiere, y corregido.
    p.entrada.value = "Yo no fui.";
    p.renglon.avisar("submit");
    expect(al.enviar.mock.calls).toEqual([["Yo no fui."]]);
  });

  it("a los 22 segundos corta solo", async () => {
    const p = crearCampo();
    await p.tocar();
    await pasan(SEGUNDOS_DE_VOZ - 0.1);
    expect(p.dibujo()).toBe("escuchando");
    await pasan(0.2);
    expect(oir).toHaveBeenCalledOnce();
    expect(p.entrada.value).toBe("No fui yo.");
  });

  it("una explicación larga entra entera, aunque se piense mientras se habla", async () => {
    const larga =
      "Estábamos tironeando con Bruno porque no me dejaba apoyar la hoja, entonces después de que nos pusimos de acuerdo y me dejó lugar, él golpeó la mesa y se cayó el acrílico.";
    // Quien piensa mientras habla dice unas 115 palabras por minuto, y tiene que sobrar cerca de un 30%.
    const dura = (larga.split(" ").length / 115) * 60;
    expect(SEGUNDOS_DE_VOZ / dura).toBeGreaterThan(1.28);
    respuesta = { texto: larga, cortado: false };
    const p = crearCampo();
    await p.tocar();
    await pasan(dura);
    expect([p.dibujo(), oir.mock.calls.length]).toEqual(["escuchando", 0]);
    await p.tocar();
    expect(p.entrada.value).toBe(larga);
    expect(p.seLee()).toEqual([avisos.leelo]);
  });

  it("lo que se dice se suma a lo escrito, y si no entra avisa", async () => {
    const p = crearCampo("Seño,");
    await p.tocar();
    await pasan(1);
    await p.tocar();
    expect(p.entrada.value).toBe("Seño, No fui yo.");
    respuesta = { texto: "acrílico ".repeat(30).trim(), cortado: false };
    await p.tocar();
    await pasan(1);
    await p.tocar();
    expect(p.entrada.value.length).toBeLessThanOrEqual(LARGO_MENSAJE);
    expect(p.entrada.value).toMatch(/^Seño, No fui yo\. acrílico .*acrílico$/);
    expect(p.seLee()).toEqual([avisos.cortado]);
  });

  it("mientras escucha o pasa a texto no se puede enviar ni escribir, y después sí", async () => {
    const p = crearCampo("algo");
    await p.tocar();
    expect([p.entrada.readOnly, p.enviar.disabled]).toEqual([true, true]);
    p.renglon.avisar("submit");
    expect(al.enviar).not.toHaveBeenCalled();
    await pasan(1);
    await p.tocar();
    expect([p.entrada.readOnly, p.enviar.disabled]).toEqual([false, false]);
    p.renglon.avisar("submit");
    expect(al.enviar).toHaveBeenCalledOnce();
  });

  it("el micrófono se pide recién al tocar el botón, y solo para oír", async () => {
    const p = crearCampo();
    await pasan(30);
    expect(telefono.pedidos).toEqual([]);
    await p.tocar();
    expect(telefono.pedidos).toEqual([{ audio: expect.any(Object) }]);
    expect(telefono.grabadoras[0]!.opciones).toEqual({ mimeType: "audio/webm;codecs=opus", audioBitsPerSecond: 32_000 });
  });

  it("los Safari de antes graban en el otro formato", async () => {
    telefono.formatos = ["audio/mp4"];
    const p = crearCampo();
    await p.tocar();
    await pasan(1);
    await p.tocar();
    expect(oir.mock.calls[0]![0].type).toBe("audio/mp4");
  });

  it("si no se puede hablar, el campo queda como siempre", () => {
    const campo = armar("", null, al);
    expect(campo.elementos).toHaveLength(1);
    expect((campo.elementos[0] as unknown as Elemento).hijos).toHaveLength(2);
  });
});

describe("se nota que el micrófono oye", () => {
  it("la onda aparece al hablar, crece con el volumen y se llena hasta los 22 segundos", async () => {
    const p = crearCampo();
    expect(p.onda.hidden).toBe(true);
    await p.tocar();
    // Lo que tarda en llenarse cada barra.
    const barra = SEGUNDOS_DE_VOZ / 40;
    enElMicrofono.fuerza = 0.002;
    await pasan(barra + 0.01);
    expect(p.onda.hidden).toBe(false);
    enElMicrofono.fuerza = 0.1;
    await pasan(barra * 2 - 0.1);
    const [bajito, , fuerte] = p.barras();
    expect(fuerte!).toBeGreaterThan(bajito! * 2);
    expect(p.barras()).toHaveLength(3);
    await pasan(barra * 17);
    expect(p.barras()).toHaveLength(20);
    await pasan(barra * 20);
    expect(p.barras()).toHaveLength(40);
    for (const alto of p.barras()) expect(alto).toBeLessThanOrEqual(100);
  });

  it("cuando oye una voz lo dice, y el lector no habla encima", async () => {
    const p = crearCampo();
    await p.tocar();
    expect(p.seLee()).toEqual([avisos.escuchando]);
    await pasan(0.3);
    expect([p.seLee(), p.dibujo(), p.boton.getAttribute("aria-label"), p.dicho.textContent]).toEqual([[avisos.oyendo], "escuchando", terminar, ""]);
  });

  it("si en 3 segundos no oye nada avisa, también al lector, y si después oye lo corrige", async () => {
    const p = crearCampo();
    enElMicrofono.fuerza = 0.001;
    await p.tocar();
    await pasan(2.9);
    expect(p.seLee()).toEqual([avisos.escuchando]);
    await pasan(0.2);
    expect([p.seLee(), p.dibujo(), p.dicho.textContent]).toEqual([[avisos.sin_voz], "escuchando", avisos.sin_voz]);
    enElMicrofono.fuerza = 0.08;
    await pasan(0.3);
    expect(p.seLee()).toEqual([avisos.oyendo]);
    // Una pausa para pensar no es no hablar.
    enElMicrofono.fuerza = 0;
    await pasan(5);
    expect(p.seLee()).toEqual([avisos.oyendo]);
  });

  it("el ruido del toque no cuenta como una voz", async () => {
    const p = crearCampo();
    await p.tocar();
    await pasan(0.1);
    enElMicrofono.fuerza = 0;
    await pasan(1);
    expect(p.seLee()).toEqual([avisos.escuchando]);
  });

  it("se queda quieta mientras pasa a texto, y al terminar vuelve el campo", async () => {
    const p = crearCampo();
    let contestar = (_: RespuestaDeVoz) => {};
    oir.mockImplementation(() => new Promise((listo) => (contestar = listo)));
    await p.tocar();
    await pasan(1);
    await p.tocar();
    const quedo = p.barras();
    await pasan(1);
    expect([p.onda.hidden, p.onda.clases, p.barras()]).toEqual([false, ["onda", "quieta"], quedo]);
    contestar({ texto: "No fui yo.", cortado: false });
    await calma();
    expect(p.onda.hidden).toBe(true);
    // La próxima vez empieza vacía.
    await p.tocar();
    expect([p.onda.hidden, p.barras()]).toEqual([true, []]);
  });

  it("si se cancela, desaparece y nadie sigue midiendo", async () => {
    const p = crearCampo();
    await p.tocar();
    await pasan(1);
    expect(enElMicrofono.midiendo).toBe(1);
    ventana.avisar("keydown", { key: "Escape" });
    expect([p.onda.hidden, enElMicrofono.midiendo]).toEqual([true, 0]);
    await pasan(5);
    expect([p.onda.hidden, p.seLee()]).toEqual([true, [avisos.listo]]);
  });

  it("si el navegador no deja medir, no muestra una onda chata ni dice que no oye, y se graba igual", async () => {
    vi.stubGlobal("MediaStreamAudioSourceNode", class {
      constructor() {
        throw Object.assign(new Error("No."), { name: "NotSupportedError" });
      }
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const p = crearCampo();
    await p.tocar();
    await pasan(5);
    expect([p.onda.hidden, p.seLee()]).toEqual([true, [avisos.escuchando]]);
    await p.tocar();
    expect(p.entrada.value).toBe("No fui yo.");
  });

  it("lo que mide no sale por los parlantes, y la onda no se lee en voz alta", async () => {
    const p = crearCampo();
    await p.tocar();
    await pasan(1);
    expect(loQueSeOye(reloj.ahora)).toBeLessThan(0.001);
    expect(p.onda.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("con teclado y con lector de pantalla", () => {
  it("el lector anuncia cada cambio, y lo que quedó escrito", async () => {
    const p = crearCampo();
    expect([p.dicho.getAttribute("role"), p.dicho.textContent]).toEqual(["status", ""]);
    expect(p.estado.getAttribute("aria-hidden")).toBe("true");
    const aviso = (p.estado.hijos as Elemento[]).find((renglon) => renglon.getAttribute("id") === p.boton.getAttribute("aria-describedby"));
    expect(aviso!.textContent).toBe(avisos.listo);
    await p.tocar();
    expect(p.dicho.textContent).toBe(avisos.escuchando);
    await pasan(1);
    await p.tocar();
    expect(p.dicho.textContent).toBe(`Quedó escrito: «No fui yo.». ${avisos.leelo}`);
  });

  it("dejar apretado Enter no prende y apaga el micrófono", () => {
    const p = crearCampo();
    expect(p.renglon.avisar("keydown", { key: "Enter", repeat: true })).toBe(true);
    expect(p.renglon.avisar("keydown", { key: "Enter", repeat: false })).toBe(false);
  });

  it("con mouse el cursor queda en el campo, y con el dedo no abre el teclado", async () => {
    for (const conDedo of [false, true]) {
      ventana.conDedo = conDedo;
      const p = crearCampo();
      await p.tocar();
      expect(pagina.activeElement).toBe(p.boton);
      await pasan(1);
      await p.tocar();
      expect(pagina.activeElement).toBe(conDedo ? p.boton : p.entrada);
    }
  });

  it("Escape cancela también mientras pasa a texto, y lo que llega después no cuenta", async () => {
    const p = crearCampo("algo");
    let contestar = (_: RespuestaDeVoz) => {};
    oir.mockImplementation(() => new Promise((listo) => (contestar = listo)));
    await p.tocar();
    await pasan(1);
    await p.tocar();
    expect(p.dibujo()).toBe("pasando");
    ventana.avisar("keydown", { key: "Escape" });
    expect(oir.mock.calls[0]![1].aborted).toBe(true);
    contestar({ texto: "Fui yo.", cortado: false });
    await calma();
    expect([p.entrada.value, p.dibujo(), p.seLee()]).toEqual(["algo", "listo", [avisos.listo]]);
  });
});

describe("cuando no se puede", () => {
  const FALLAS: [caso: string, preparar: () => void, aviso: keyof typeof avisos][] = [
    ["niegan el permiso", () => (telefono.permiso = { falla: "NotAllowedError" }), "permiso"],
    ["el navegador no lo deja", () => (telefono.permiso = { falla: "SecurityError" }), "permiso"],
    ["no hay micrófono", () => (telefono.permiso = { falla: "NotFoundError" }), "sin_microfono"],
    ["lo está usando otro programa", () => (telefono.permiso = { falla: "NotReadableError" }), "sin_microfono"],
    ["el navegador no sabe grabar", () => (telefono.formatos = []), "sin_microfono"],
    ["la página no es segura", () => vi.stubGlobal("navigator", { audioSession: navegador.audioSession }), "sin_https"],
    ["no se grabó nada", () => (telefono.pesa = 0), "no_entendio"],
    ["pesa demasiado", () => (telefono.pesa = PESO_DE_VOZ + 1), "no_entendio"],
    ["no se entendió", () => (respuesta = { falla: "no_entendio" }), "no_entendio"],
    ["no hay conexión", () => (respuesta = { falla: "falla" }), "falla"],
    ["el servidor no lo acepta", () => (respuesta = { falla: "pedido" }), "falla"],
    ["son muchos seguidos", () => (respuesta = { falla: "limite" }), "limite"],
    ["por hoy no se puede hablar más", () => (respuesta = { falla: "voz_agotada" }), "voz_agotada"],
  ];

  it.each(FALLAS)("si %s, avisa y se sigue escribiendo sin perder nada", async (_, preparar, aviso) => {
    preparar();
    const p = crearCampo("lo que ya había");
    await p.tocar();
    await pasan(1);
    if (p.dibujo() === "escuchando") await p.tocar();
    expect([p.dibujo(), p.seLee(), p.dicho.textContent]).toEqual(["no_se_pudo", [avisos[aviso]], avisos[aviso]]);
    expect([p.entrada.value, p.entrada.readOnly, p.enviar.disabled]).toEqual(["lo que ya había", false, false]);
    p.renglon.avisar("submit");
    expect(al.enviar.mock.calls).toEqual([["lo que ya había"]]);
    expect(p.boton.getAttribute("aria-label")).toBe(hablar);
  });

  it.each(["sin_ia", "pausa"] as const)("si se terminó el cupo (%s), avisa afuera: tampoco se puede escribir", async (falla) => {
    respuesta = { falla };
    const p = crearCampo();
    await p.tocar();
    await pasan(1);
    await p.tocar();
    expect(al.sinIa.mock.calls).toEqual([[falla]]);
  });

  it("si el texto no llega nunca, a los 20 segundos deja de esperar", async () => {
    oir.mockImplementation((_, corte) => new Promise((listo) => corte.addEventListener("abort", () => listo({ falla: "falla" }))));
    const p = crearCampo();
    await p.tocar();
    await pasan(1);
    await p.tocar();
    expect(p.dibujo()).toBe("pasando");
    await pasan(21);
    expect(p.seLee()).toEqual([avisos.falla]);
  });

  it("un toque doble sin querer no manda nada", async () => {
    const p = crearCampo();
    await p.tocar();
    await p.tocar();
    expect(oir).not.toHaveBeenCalled();
    expect(p.seLee()).toEqual([avisos.no_entendio]);
  });
});

describe("mientras se graba", () => {
  it("no se oye nada, se toque lo que se toque, y el teléfono no corta el micrófono", async () => {
    const p = crearCampo();
    expect(suena()).toBe(true);
    await p.tocar();
    await pasan(1);
    const intentos: (() => void)[] = [
      () => {},
      () => audio.despertar(),
      () => audio.callar(true),
      () => audio.callar(false),
      () => audio.pausar(false),
      () => audio.despertar(),
    ];
    for (const intento of intentos) {
      intento();
      expect(suena()).toBe(false);
      expect(audio.seOye()).toBe(false);
      expect([telefono.tipo, telefono.pistas[0]!.estado]).toEqual(["play-and-record", "viva"]);
    }
    await p.tocar();
    expect(suena()).toBe(true);
  });

  it("se calla antes de abrir el micrófono, y avisa para que Norma también se calle", async () => {
    const orden: string[] = [];
    al.hablar.mockImplementation(() => void orden.push(`norma, ${telefono.tipo}, ${telefono.pedidos.length}`));
    const p = crearCampo();
    await p.tocar();
    expect(orden).toEqual(["norma, playback, 0"]);
    expect(telefono.tipos.at(-1)).toBe("play-and-record");
    expect(telefono.pistas[0]!.estado).toBe("viva");
  });
});

// Si no vuelve, el juego queda mudo o con el volumen raro, y la luz del micrófono prendida.
describe("al terminar, vuelve todo", () => {
  const tapar = (si: boolean) => {
    pagina.hidden = si;
    pagina.avisar("visibilitychange");
  };
  const CASOS: [caso: string, pasa: (p: Prueba) => Promise<unknown> | void, preparar?: () => void][] = [
    ["si se graba bien", (p) => p.tocar()],
    ["si se cancela con Escape", () => void ventana.avisar("keydown", { key: "Escape" })],
    ["si niegan el permiso", () => {}, () => (telefono.permiso = { falla: "NotAllowedError" })],
    ["si no hay micrófono", () => {}, () => (telefono.permiso = { falla: "NotFoundError" })],
    ["si el navegador no sabe grabar", () => {}, () => (telefono.formatos = [])],
    ["si falla el envío", (p) => p.tocar(), () => (respuesta = { falla: "falla" })],
    ["si la grabadora falla", () => telefono.grabadoras[0]!.avisar("error")],
    ["si la grabadora no entrega nada", async (p) => (await p.tocar(), await pasan(3)), () => (telefono.entrega = false)],
    ["si se corta solo a los 22 segundos", () => pasan(SEGUNDOS_DE_VOZ)],
    ["si desconectan el micrófono", () => telefono.pistas[0]!.cortar()],
    ["si se cambia de pestaña a la mitad", async () => (tapar(true), await calma(), tapar(false))],
    ["si se elige una respuesta sugerida", (p) => p.campo.dejarDeOir()],
    ["si tocan de nuevo mientras se pide permiso", (p) => p.tocar(), () => (telefono.permiso = "espera")],
    ["si cancelan mientras se pide permiso, y después lo dan", async () => (ventana.avisar("keydown", { key: "Escape" }), telefono.aceptar(), await calma()), () => (telefono.permiso = "espera")],
  ];

  for (const prendido of [true, false]) {
    it.each(CASOS)(`%s, con el parlante ${prendido ? "prendido" : "apagado"}`, async (_, pasa, preparar) => {
      preparar?.();
      audio.callar(!prendido);
      const antes = [pagina.cuantos("visibilitychange"), ventana.cuantos("keydown")];
      const p = crearCampo();
      await p.tocar();
      await pasan(1);
      await pasa(p);
      await calma();
      expect(telefono.tipos).toContain("play-and-record");
      expect(telefono.tipo).toBe(prendido ? "playback" : "ambient");
      await pasan(0.2);
      expect(suena()).toBe(prendido);
      expect(telefono.pistas.filter(({ estado }) => estado === "viva")).toEqual([]);
      expect([pagina.cuantos("visibilitychange"), ventana.cuantos("keydown")]).toEqual(antes);
      expect(["escuchando", "pasando"]).not.toContain(p.dibujo());
      // Y se puede volver a hablar.
      reiniciar();
      respuesta = { texto: "No fui yo.", cortado: false };
      p.entrada.value = "";
      await p.tocar();
      await pasan(1);
      await p.tocar();
      expect(p.entrada.value).toBe("No fui yo.");
    });
  }

  it("en un navegador que no corta el micrófono por su cuenta, un permiso que llega tarde tampoco lo deja prendido", async () => {
    vi.stubGlobal("navigator", { mediaDevices: navegador.mediaDevices });
    telefono.tipo = "auto";
    telefono.permiso = "espera";
    const p = crearCampo();
    await p.tocar();
    ventana.avisar("keydown", { key: "Escape" });
    telefono.aceptar();
    await calma();
    expect(telefono.pistas.map(({ estado }) => estado)).toEqual(["soltada"]);
    expect([telefono.grabadoras.length, p.dibujo(), suena()]).toEqual([0, "listo", true]);
  });

  it("el micrófono se suelta antes de que vuelva el sonido", async () => {
    const p = crearCampo();
    await p.tocar();
    await pasan(1);
    await p.tocar();
    // Si fuera al revés, el teléfono lo habría cortado.
    expect(telefono.pistas.map(({ estado }) => estado)).toEqual(["soltada"]);
  });
});

describe("si aparece el botón", () => {
  const pedir = async (hay: unknown, desarrollo: boolean) => {
    vi.stubGlobal("fetch", async () => (hay instanceof Error ? Promise.reject(hay) : Response.json(hay)));
    vi.stubGlobal("Worker", class {});
    return (await import("../src/interfaz/juego")).sePuedeHablar(desarrollo);
  };

  it("en la versión publicada hace falta que el navegador grabe y que haya IA", async () => {
    expect(await pedir({ hay: true }, false)).toBe(true);
    expect(await pedir({ hay: false }, false)).toBe(false);
    expect(await pedir({ falla: "pedido" }, false)).toBe(false);
    expect(await pedir(new Error("Sin conexión."), false)).toBe(false);
    telefono.formatos = [];
    expect(await pedir({ hay: true }, false)).toBe(false);
    telefono.formatos = ["audio/mp4"];
    vi.stubGlobal("navigator", {});
    expect(await pedir({ hay: true }, false)).toBe(false);
  });

  it("mientras se desarrolla se ve igual aunque no grabe", async () => {
    vi.stubGlobal("navigator", {});
    expect(await pedir({ hay: true }, true)).toBe(true);
  });
});

describe("lo que sale del navegador", () => {
  it("manda el audio y los turnos, nada más, y no lo deja en ningún lado", async () => {
    const pedidos: RequestInit[] = [];
    vi.stubGlobal("fetch", async (_: string, opciones: RequestInit) => (pedidos.push(opciones), Response.json({ texto: "hola", cortado: false })));
    const prohibido = () => {
      throw new Error("No se puede usar.");
    };
    for (const nombre of ["localStorage", "sessionStorage", "indexedDB", "caches"]) vi.stubGlobal(nombre, new Proxy({}, { get: prohibido, set: prohibido }));
    const { pasarATexto } = await import("../src/red/voz");
    const bytes = Uint8Array.from({ length: 20_001 }, (_, i) => i % 256);
    const corte = new AbortController().signal;
    expect(await pasarATexto({ idioma: "es", bruno: "duda", turnos: [] }, new Blob([bytes]), corte)).toEqual({ texto: "hola", cortado: false });
    const cuerpo = JSON.parse(String(pedidos[0]!.body)) as { audio: string };
    expect(cuerpo).toEqual({ idioma: "es", bruno: "duda", turnos: [], audio: Buffer.from(bytes).toString("base64") });
  });

  it.each([[{}], [{ texto: 3 }], [null], [{ falla: "limite" }]])("no se fía de lo que vuelve: %j", async (cuerpo) => {
    vi.stubGlobal("fetch", async () => Response.json(cuerpo));
    const { pasarATexto } = await import("../src/red/voz");
    const vuelve = await pasarATexto({ idioma: "es", bruno: "duda", turnos: [] }, new Blob(["x"]), new AbortController().signal);
    expect(vuelve).toEqual({ falla: cuerpo && "falla" in cuerpo ? "limite" : "falla" });
  });
});
