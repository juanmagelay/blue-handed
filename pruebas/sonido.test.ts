import { beforeAll, describe, expect, it, vi } from "vitest";
import { GOLPE, TURNOS } from "../src/cinematica/accidente";
import { DURACION } from "../src/cinematica/planos";
import { contar, narrarElFinal, RELOJ } from "../src/interfaz/guion";
import { EN_LA_CINEMATICA, FONDOS, type Ambiente, type Capa } from "../src/sonido/mezclas";
import type { Muestra } from "../src/interfaz/muestras";
import type { Final } from "../src/reglas/tipos";
import { enBucle, HZ } from "../src/sonido/sintesis";
import { COMPLETO, GANASTE, leer, PERDISTE, temaDeGanaste, temaDePerdiste } from "../src/sonido/tema";
import { Fuente, fuentes, instalar, loQueSeOye, reloj } from "./audio-de-mentira";

// Lo mínimo de una página para armar la escena de verdad.
class Elemento {
  hidden = false;
  textContent = "";
  style = { setProperty() {} };
  classList = { add() {}, remove() {}, toggle() {} };
  private atributos = new Map<string, string>();
  childElementCount = 0;
  setAttribute = (nombre: string, valor: string) => void this.atributos.set(nombre, valor);
  getAttribute = (nombre: string) => this.atributos.get(nombre) ?? null;
  removeAttribute = (nombre: string) => void this.atributos.delete(nombre);
  toggleAttribute() {}
  addEventListener() {}
  append() {}
  replaceChildren() {}
  replaceWith() {}
}

// Cuánto dura cada una, en segundos. Las grabaciones llegan por otro camino.
const ARMADAS = { inicio: 40, ganaste: 14, perdiste: 15, timbre: 3 };
const GRABADA = 26;

// Cuánto se oye una capa de la cinemática en un momento.
function enElAula(capa: Capa, t: number): number {
  let va = 0;
  EN_LA_CINEMATICA.forEach(({ desde, tarda, mezcla }, i) => {
    if (t < desde) return;
    const hasta = Math.min(t, EN_LA_CINEMATICA[i + 1]?.desde ?? Infinity);
    va += ((mezcla[capa] ?? 0) - va) * Math.min(1, (hasta - desde) / tarda);
  });
  return va;
}

describe("lo que suena de fondo", () => {
  it("en la cinemática, la música se va antes de que discutan", () => {
    expect(enElAula("inicio", 2)).toBe(1);
    expect(enElAula("inicio", Math.min(TURNOS.juli[0][0], TURNOS.bruno[0][0]) - 0.2)).toBe(0);
  });

  it("los demás bajan la voz durante la discusión y vuelven cuando se arreglan", () => {
    for (const [desde, hasta] of [...TURNOS.juli, ...TURNOS.bruno]) expect(enElAula("aula", (desde + hasta) / 2)).toBeLessThan(0.5);
    expect(enElAula("aula", 14)).toBe(1);
  });

  it("desde un segundo antes del golpe hasta el final no queda nada", () => {
    expect(enElAula("aula", GOLPE - 2.1)).toBe(1);
    for (let t = GOLPE - 1; t < DURACION; t += 0.1) for (const capa of ["inicio", "aula"] as const) expect(enElAula(capa, t)).toBeCloseTo(0, 9);
  });

  it("el despacho y el juego detenido no tienen nada de fondo", () => {
    expect(FONDOS.despacho.mezcla).toEqual({});
    expect(FONDOS.detenido.mezcla).toEqual({});
  });

  it("el recreo se oye desde el timbre hasta que Norma cierra la charla", () => {
    const [suena, pregunta] = contar([{ tipo: "escena", escena: "timbre" }, { tipo: "norma", frase: "ultima_pregunta" }], "duda", "", false);
    expect(suena!.fondo!.mezcla).toEqual({ recreo: 1 });
    expect(pregunta!.fondo).toBeUndefined();
    const final = { id: "A1", bruno: "duda", testigo: false, libretas: { juli: null, bruno: null } } as const;
    const [cierre] = contar([{ tipo: "norma", frase: "que_pase_bruno" }, { tipo: "final", final }], "duda", "", false);
    expect(cierre!.fondo!.mezcla).toEqual({});
    // Si nadie dice "Que pase Bruno", se corta igual cuando empieza el final.
    for (const pagina of narrarElFinal([{ texto: "Entra Sofi.", acto: "sofi" }, { texto: "Norma escribe." }])) expect(pagina.fondo!.mezcla).toEqual({});
  });
});

describe("el tema", () => {
  it("las tres versiones empiezan con la misma melodía", () => {
    const comienzo = ({ melodia }: typeof COMPLETO) => leer(melodia.slice(0, 2)).map(({ nota, pulso, dura }) => [nota.replace(/[#\d]/g, ""), pulso, dura]);
    expect(comienzo(GANASTE)).toEqual(comienzo(COMPLETO));
    expect(comienzo(PERDISTE)).toEqual(comienzo(COMPLETO));
  });

  it("ganar resuelve en la nota del principio, y perder no", () => {
    const [primera, ultima] = [leer(GANASTE.melodia)[0]!, leer(GANASTE.melodia).at(-1)!].map(({ nota }) => nota[0]);
    expect(ultima).toBe(primera);
    expect(leer(PERDISTE.melodia).at(-1)!.nota[0]).not.toBe(leer(PERDISTE.melodia)[0]!.nota[0]);
  });

  it.each([temaDeGanaste, temaDePerdiste])("%o dura entre 10 y 15 segundos y termina en silencio", (armar) => {
    const { izquierda } = armar();
    expect(izquierda.length / HZ).toBeGreaterThanOrEqual(10);
    expect(izquierda.length / HZ).toBeLessThanOrEqual(15);
    expect(Math.abs(izquierda.at(-1)!)).toBeLessThan(0.001);
  });
});

describe("una grabación que se repite", () => {
  const HZ_DE_PRUEBA = 8000;
  it("no hace un salto en la unión", () => {
    const onda = Float32Array.from({ length: 10 * HZ_DE_PRUEBA }, (_, i) => Math.sin((2 * Math.PI * 97.3 * i) / HZ_DE_PRUEBA));
    const vuelta = enBucle(onda, HZ_DE_PRUEBA);
    let mayor = 0;
    for (let i = 1; i < vuelta.length; i++) mayor = Math.max(mayor, Math.abs(vuelta[i]! - vuelta[i - 1]!));
    expect(Math.abs(vuelta[0]! - vuelta.at(-1)!)).toBeLessThanOrEqual(mayor);
  });

  it("no baja ni sube el volumen mientras se cruzan el final y el principio", () => {
    let semilla = 1;
    const ruido = Float32Array.from({ length: 10 * HZ_DE_PRUEBA }, () => ((semilla = (semilla * 48271) % 2147483647) / 2147483647) * 2 - 1);
    const vuelta = enBucle(ruido, HZ_DE_PRUEBA);
    const fuerza = (desde: number, hasta: number) => Math.sqrt(vuelta.slice(desde * HZ_DE_PRUEBA, hasta * HZ_DE_PRUEBA).reduce((suma, x) => suma + x * x, 0) / ((hasta - desde) * HZ_DE_PRUEBA));
    expect(fuerza(0.5, 1)).toBeCloseTo(fuerza(3, 6), 1);
  });
});

describe("lo que llega a los parlantes", () => {
  let escena: import("../src/interfaz/escena").Escena;
  let audio: typeof import("../src/interfaz/audio");
  let sonido: typeof import("../src/interfaz/sonido");
  let fondo: typeof import("../src/interfaz/fondo");
  let muestras: typeof import("../src/interfaz/muestras");
  const pedidos: string[] = [];
  let fallan = false;
  const llegar = (nombre: Muestra, dura: number) => {
    const onda = new Float32Array(dura * HZ);
    muestras.guardar(nombre, [onda, onda], HZ);
  };
  const ir = (lugar: Ambiente) => escena.ir(lugar, "");
  // Lo más fuerte desde ahora, durante tantos segundos.
  const deAcaA = (segundos: number, desde = 0) => {
    let mas = 0;
    for (let t = desde; t < segundos; t += 0.05) mas = Math.max(mas, loQueSeOye(reloj.ahora + t));
    return mas;
  };
  const deFondo = (): Fuente[] => fuentes.filter((fuente) => fuente.opciones.buffer && fuente.opciones.loop && fuente.seOye(reloj.ahora + 3) > 0.001);

  beforeAll(async () => {
    instalar();
    Object.assign(globalThis, {
      document: { hidden: false, createElement: () => new Elemento() },
      window: { matchMedia: () => ({ matches: false }) },
      fetch: async (direccion: string) => {
        pedidos.push(direccion);
        if (fallan) throw new Error("Sin conexión.");
        return { ok: true, arrayBuffer: async () => new ArrayBuffer(GRABADA) };
      },
    });
    audio = await import("../src/interfaz/audio");
    sonido = await import("../src/interfaz/sonido");
    fondo = await import("../src/interfaz/fondo");
    muestras = await import("../src/interfaz/muestras");
    escena = (await import("../src/interfaz/escena")).crearEscena();
  });

  it("si no se pueden bajar los murmullos ni armar la música, el juego sigue", async () => {
    fallan = true;
    expect(() => muestras.prepararMuestras()).not.toThrow();
    await new Promise((listo) => setTimeout(listo));
    fallan = false;
    expect(muestras.muestra("aula")).toBeNull();
  });

  it("los murmullos se bajan antes del primer toque, listos para repetirse", async () => {
    pedidos.length = 0;
    muestras.prepararMuestras();
    await new Promise((listo) => setTimeout(listo));
    expect(pedidos).toHaveLength(2);
    for (const nombre of ["aula", "recreo"] as const) expect(muestras.muestra(nombre)!.duration).toBeCloseTo(GRABADA - 1.7, 1);
    expect(reloj.contextos).toBe(0);
  });

  it("no intenta sonar antes del primer toque, y con ese toque arranca la música", () => {
    for (const [nombre, dura] of Object.entries(ARMADAS)) llegar(nombre as Muestra, dura);
    ir("inicio");
    expect(fuentes).toHaveLength(0);
    audio.despertar();
    expect(deAcaA(0.02)).toBeLessThan(0.02);
    expect(deAcaA(2, 1)).toBeCloseTo(fondo.CAPAS.inicio.volumen, 3);
    // Otro toque no la vuelve a empezar.
    audio.despertar();
    expect(deFondo()).toHaveLength(1);
  });

  it("al cambiar de lugar, lo de antes se va de a poco y queda solo lo nuevo", () => {
    reloj.ahora = 10;
    ir("aula");
    expect(loQueSeOye(10.05)).toBeGreaterThan(0.05);
    expect(deFondo()).toHaveLength(1);
    expect(deAcaA(4, 2)).toBeCloseTo(fondo.CAPAS.aula.volumen, 3);
    reloj.ahora = 20;
    ir("despacho");
    expect(deAcaA(30, 1)).toBe(0);
  });

  it("cuando alguien habla, lo de fondo baja y después vuelve", () => {
    reloj.ahora = 100;
    ir("pasillo");
    reloj.ahora = 110;
    const [chicos] = deFondo();
    const normal = chicos!.seOye(110);
    sonido.crearSonido().sonar("voz_bruno");
    expect(chicos!.seOye(110.3)).toBeLessThan(normal * 0.6);
    expect(chicos!.seOye(113)).toBeCloseTo(normal, 3);
  });

  it("el juego detenido va en silencio absoluto, también con lo que venía de antes", () => {
    reloj.ahora = 200;
    ir("despacho");
    fondo.mezclar({ tarda: 0, mezcla: { recreo: 1, inicio: 1 } });
    const canales = [sonido.crearSonido(), sonido.crearSonido()] as const;
    reloj.ahora = 205;
    canales[0].tocar(RELOJ);
    canales[1].tocar([{ cuando: 0, ruido: "elige" }, { cuando: 0, ruido: "timbre" }, { cuando: 5, ruido: "golpe" }]);
    expect(deAcaA(0.2)).toBeGreaterThan(0.05);
    expect(deAcaA(20, 6)).toBeGreaterThan(0.05);

    ir("detenido");
    // Se apaga en una décima, para que no haga un chasquido.
    expect(deAcaA(60, 0.1)).toBeLessThan(0.0001);

    // Nada nuevo puede empezar, venga de donde venga.
    reloj.ahora = 206;
    for (const canal of canales) canal.sonar("elige");
    sonido.crearSonido().sonar("voz_norma");
    escena.seguir({ de: "narracion", texto: "", suena: RELOJ });
    llegar("inicio", 40);
    audio.despertar();
    audio.callar(true);
    audio.callar(false);
    expect(deAcaA(60)).toBeLessThan(0.0001);
  });

  it("al volver al inicio suena la música y nada de lo de antes", () => {
    reloj.ahora = 207;
    ir("inicio");
    expect(deFondo()).toHaveLength(1);
    expect(deAcaA(20, 2)).toBeCloseTo(fondo.CAPAS.inicio.volumen, 3);
    // Los canales de antes vuelven a servir.
    reloj.ahora = 230;
    sonido.crearSonido().sonar("golpe");
    expect(deAcaA(0.3)).toBeGreaterThan(0.2);
  });

  it("el parlante apaga todo y lo vuelve a prender", () => {
    reloj.ahora = 240;
    audio.callar(true);
    expect(deAcaA(5, 0.2)).toBeLessThan(0.0001);
    reloj.ahora = 250;
    audio.callar(false);
    expect(deAcaA(2, 1)).toBeCloseTo(fondo.CAPAS.inicio.volumen, 3);
  });

  it("si se cambia de pestaña se pausa, y al volver sigue", async () => {
    audio.pausar(true);
    expect(reloj.anda).toBe(false);
    audio.pausar(false);
    expect(reloj.anda).toBe(true);
  });

  it("si el sonido falla, al volver a jugar se cambia de lugar igual", () => {
    reloj.ahora = 300;
    escena.terminar("", { titulo: "", texto: "", libretas: { juli: "Una nota." } } as unknown as Final);
    expect(escena.elemento.getAttribute("data-tension")).toBe("3");
    const falla = () => {
      throw new Error("El navegador no quiso.");
    };
    const avisos = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(Fuente.prototype, "stop").mockImplementation(falla);
    vi.stubGlobal("AudioBufferSourceNode", falla);
    ir("pasillo");
    sonido.crearSonido().sonar("golpe");
    expect(avisos).toHaveBeenCalled();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    expect(escena.elemento.getAttribute("data-lugar")).toBe("pasillo");
    expect(escena.elemento.getAttribute("data-tension")).toBe("0");

    // Y en cuanto el sonido vuelve a andar, se oye.
    reloj.ahora = 310;
    ir("aula");
    expect(deFondo()).toHaveLength(1);
  });
});
