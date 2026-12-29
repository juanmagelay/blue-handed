import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { codigoDe, gastoDe, red } from "../servidor/cupo";
import { SinCupo, type IA } from "../servidor/ia";
import { iaSimulada } from "../servidor/ia-simulada";
import { atender } from "../servidor/norma";
import type { Oido } from "../servidor/oido";
import { APARTA, TOPES } from "../servidor/reparto";
import { SEGUNDOS_DE_VOZ } from "../src/red/tipos";
import { atenderVoz } from "../servidor/voz";
import { crearContador } from "./contador-de-mentira";

const AUDIO = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(2996, 7)]).toString("base64");
const HORA = 3_600_000;

let caja: ReturnType<typeof crearContador>;
beforeEach(() => void (caja = crearContador()));

// Cuánto gasta cada uno, en neurons.
const ia = (gasta: number | null): IA => (turno, gastar) => iaSimulada(turno, () => gastar(gasta));
const oido = (gasta: number): Oido => async () => ({ text: "No fui yo.", usage: { neurons: gasta } });

const pedir = (ruta: string, cuerpo: object, conexion: string) =>
  new Request(`https://juego.prueba${ruta}`, {
    method: "POST",
    headers: { "content-type": "application/json", "cf-connecting-ip": conexion },
    body: JSON.stringify({ bruno: "duda", turnos: [], ...cuerpo }),
  });
const comun = () => ({ clave: "clave de prueba", permitir: async () => true, contador: caja.contador });
// "bien", o por qué no.
const como = async (respuesta: Response) => ((await respuesta.json()) as { falla?: string }).falla ?? "bien";
const escribir = async (conexion = "1.1.1.1", con = ia(15), mensaje = "estaba con mi hoja") =>
  como(await atender(pedir("/api/norma", { mensaje }, conexion), { ...comun(), ia: con, instrucciones: null }));
const hablar = async (conexion = "1.1.1.1", con = oido(2.3)) => como(await atenderVoz(pedir("/api/voz", { audio: AUDIO }, conexion), { ...comun(), oido: con }));
// Cuántos pasan antes del primero que no, y por qué.
async function hastaQueNo(hacer: (vez: number) => Promise<string>): Promise<[cuantos: number, porque: string]> {
  for (let vez = 0; vez < 2000; vez++) {
    const paso = await hacer(vez);
    if (paso !== "bien") return [vez, paso];
  }
  throw new Error("Nunca frenó.");
}

describe("cuánto puede gastar cada uno", () => {
  it("el límite por minuto recibe el mismo código que el contador, y nunca la dirección", async () => {
    const vistos: string[] = [];
    const entorno = { ...comun(), permitir: async (quien: string) => (vistos.push(quien), true) };
    const casa = ["2001:db8:1:2::a", "2001:db8:1:2:ffff::b"];
    for (const conexion of [...casa, "1.1.1.1"]) {
      await atender(pedir("/api/norma", { mensaje: "estaba con mi hoja" }, conexion), { ...entorno, ia: ia(15), instrucciones: null });
      await atenderVoz(pedir("/api/voz", { audio: AUDIO }, conexion), { ...entorno, oido: oido(2) });
    }
    const [deLaCasa, deOtra] = await Promise.all([codigoDe("clave de prueba", casa[0]!), codigoDe("clave de prueba", "1.1.1.1")]);
    expect(vistos).toEqual([deLaCasa, deLaCasa, deLaCasa, deLaCasa, deOtra, deOtra]);
    expect(vistos.join(" ")).not.toMatch(/2001|1\.1\.1/);
  });

  it("una conexión tiene para unos 60 mensajes por día, y las demás siguen", async () => {
    const [cuantos, porque] = await hastaQueNo(() => escribir());
    expect(porque).toBe("sin_ia");
    expect(cuantos).toBeGreaterThanOrEqual(58);
    expect(cuantos).toBeLessThanOrEqual(60);
    expect(await escribir("2.2.2.2")).toBe("bien");
  });

  it("los hablados y los escritos salen de la misma cuenta", async () => {
    const [cuantos] = await hastaQueNo(async (vez) => (vez % 2 ? escribir() : hablar()));
    // De a pares, y nunca se corta entre la voz y el mensaje que se manda después.
    expect(cuantos % 2).toBe(0);
    expect(cuantos / 2).toBeGreaterThan(48);
    expect(cuantos / 2).toBeLessThan(54);
    // Lo que sobra no alcanza para hablar, que aparta 38, pero sí para uno o dos mensajes escritos de 15.
    expect(await hablar()).toBe("sin_ia");
    expect((await hastaQueNo(() => escribir()))[0]).toBeLessThanOrEqual(2);
    expect(await hablar()).toBe("sin_ia");
  });

  it("al otro día empieza de cero y no queda nada de antes", async () => {
    await hastaQueNo(() => escribir());
    const antes = [...caja.guardado.keys()].find((clave) => clave.startsWith("conexion"))!;
    caja.ahora += 10 * HORA;
    expect(await escribir()).toBe("bien");
    // Ahora hay una sola conexión y una sola hora.
    expect([...caja.guardado.keys()].map((clave) => clave.split(" ")[0]).sort()).toEqual(["conexion", "dia", "hora"]);
    expect(antes).toBeTruthy();
    // Y deja dicho que hay que borrar a las 00:00 de Londres, aunque después no juegue nadie.
    expect(caja.termina.map((cuando) => new Date(cuando).toISOString())).toEqual(["2027-01-06T00:00:00.000Z", "2027-01-07T00:00:00.000Z"]);
  });
});

describe("cuánto se puede gastar entre todos", () => {
  it("por hora, un cuarto del cupo, y a la hora siguiente se sigue", async () => {
    const [cuantos, porque] = await hastaQueNo((vez) => escribir(`10.0.0.${vez % 250}`));
    expect(porque).toBe("pausa");
    expect(cuantos * 15).toBeGreaterThan(TOPES.hora - 40);
    expect(cuantos * 15).toBeLessThanOrEqual(TOPES.hora);
    expect([await escribir("3.3.3.3"), await hablar("3.3.3.3")]).toEqual(["pausa", "pausa"]);
    caja.ahora += HORA;
    expect(await escribir("3.3.3.3")).toBe("bien");
  });

  it("para la voz, un tercio del cupo por día: después se puede seguir escribiendo", async () => {
    let gastado = 0;
    const [, porque] = await hastaQueNo(async (vez) => {
      // Se reparte en varias horas, para no chocar con el otro tope.
      if (vez && vez % 200 === 0) caja.ahora += HORA;
      const paso = await hablar(`10.0.${vez % 200}.1`, oido(9));
      if (paso === "bien") gastado += 9;
      return paso;
    });
    expect(porque).toBe("voz_agotada");
    expect(gastado).toBeGreaterThan(TOPES.voz - 20);
    expect(gastado).toBeLessThanOrEqual(TOPES.voz);
    expect(await escribir("4.4.4.4")).toBe("bien");
  });

  it("los topes son los que dice: 60 mensajes, un cuarto y un tercio", () => {
    expect(TOPES).toMatchObject({ conexion: 60 * 15, hora: 10_000 / 4, voz: 3_300 });
  });

  it("antes de escuchar aparta lo que gasta la voz más larga", () => {
    const porMinuto = 46.63;
    expect(APARTA.voz).toBeGreaterThanOrEqual((SEGUNDOS_DE_VOZ / 60) * porMinuto);
    expect(APARTA.voz).toBeLessThan((SEGUNDOS_DE_VOZ / 60) * porMinuto + 2);
  });
});

describe("cuando alguien se lo quiere gastar", () => {
  it("un audio armado para durar minutos se cuenta entero: con tres se queda sin nada", async () => {
    const [cuantos, porque] = await hastaQueNo(() => hablar("6.6.6.6", oido(388)));
    expect([cuantos, porque]).toEqual([3, "sin_ia"]);
    expect(await escribir("6.6.6.6")).toBe("sin_ia");
  });

  it("de una misma conexión pasan tres voces a la vez, y cuando terminan pasan otras", async () => {
    let soltar = () => {};
    const abierta = new Promise<void>((listo) => (soltar = listo));
    const lento: Oido = async () => {
      await abierta;
      return { text: "No fui yo.", usage: { neurons: 2 } };
    };
    const juntas = Array.from({ length: 10 }, () => hablar("7.7.7.7", lento));
    await vi.waitFor(() => expect(caja.llegaron.length).toBe(10));
    // Otra conexión no tiene la culpa.
    expect(await hablar("8.8.8.8")).toBe("bien");
    soltar();
    expect((await Promise.all(juntas)).sort()).toEqual([...Array(3).fill("bien"), ...Array(7).fill("limite")]);
    expect(await hablar("7.7.7.7")).toBe("bien");
  });

  it("insistir cuando ya no puede no gasta ni anota nada", async () => {
    await hastaQueNo(() => escribir());
    const anotaciones = caja.anotaciones;
    const llamada = vi.fn(ia(15));
    for (let i = 0; i < 50; i++) expect(await escribir("1.1.1.1", llamada)).toBe("sin_ia");
    expect(llamada).not.toHaveBeenCalled();
    expect(caja.anotaciones).toBe(anotaciones);
  });

  it("cambiar de dirección adentro de la misma casa no sirve", async () => {
    const [cuantos] = await hastaQueNo((vez) => escribir(`2800:810:5b1:9c2:${vez.toString(16)}::1`));
    expect(cuantos).toBeLessThanOrEqual(60);
  });

  it("los pedidos sin sentido no llegan al contador", async () => {
    const pedidos = [
      atender(pedir("/api/norma", { mensaje: "" }, "1.1.1.1"), { ...comun(), ia: ia(15), instrucciones: null }),
      atender(pedir("/api/norma", { mensaje: "hola", turnos: [{ sello: "a.b" }] }, "1.1.1.1"), { ...comun(), ia: ia(15), instrucciones: null }),
      atenderVoz(pedir("/api/voz", { audio: "AAAA" }, "1.1.1.1"), { ...comun(), oido: oido(2) }),
    ];
    for (const respuesta of await Promise.all(pedidos)) expect(respuesta.status).toBe(400);
    expect(caja.llegaron).toEqual([]);
  });
});

describe("lo que se anota", () => {
  const conexion = async (cual = "1.1.1.1") => caja.guardado.get(`conexion ${await codigoDe("clave de prueba", cual, Date.now())}`);

  it("es lo que gastó de verdad, sumando si preguntó dos veces", async () => {
    await escribir("1.1.1.1", ia(17.5));
    expect(await conexion()).toBe(17.5);
    await escribir("1.1.1.1", ia(10), "ilegible");
    expect(await conexion()).toBe(37.5);
  });

  it("si no se sabe cuánto fue, o falla, queda lo que se había apartado", async () => {
    await escribir("1.1.1.1", ia(null));
    expect(await conexion()).toBe(20);
    expect(await escribir("1.1.1.1", async () => Promise.reject(new Error("se cayó")))).toBe("falla");
    expect(await conexion()).toBe(40);
  });

  it("si termina después de medianoche no toca las cuentas nuevas", async () => {
    caja.ahora = Date.UTC(2027, 0, 5, 23, 59, 59);
    await escribir("1.1.1.1", async (turno, gastar) => {
      caja.ahora += 5000;
      await escribir("9.9.9.9");
      return ia(100)(turno, gastar);
    });
    const cuentas = [...caja.guardado].filter(([clave]) => clave !== "dia");
    expect(cuentas.map(([clave, valor]) => [clave.split(" ")[0], valor])).toEqual([["conexion", 15], ["hora", 15]]);
    expect(await conexion("1.1.1.1")).toBeUndefined();
  });

  it("nunca es lo que se dijo ni quién lo dijo: solo un código, de qué tipo es y números", async () => {
    await escribir("190.55.1.23", ia(15), "estaba con mi hoja y el frasco");
    await hablar("190.55.1.23");
    const todo = JSON.stringify([caja.llegaron, [...caja.guardado]]);
    for (const privado of ["190.55", "hoja", "frasco", "No fui yo", AUDIO.slice(0, 30)]) expect(todo).not.toContain(privado);
    for (const [quien, que, ...resto] of caja.llegaron) {
      expect(quien).toMatch(/^[\w+/]{16}$/);
      expect(["mensaje", "voz"]).toContain(que);
      expect(JSON.stringify(resto)).toMatch(/^(?:\[\]|\[\{"dia":\d+,"hora":\d+\},(?:[\d.]+|null)\])$/);
    }
    // Lo único que guarda el juego en Cloudflare pasa por ahí.
    const contador = readFileSync(new URL("../servidor/contador.ts", import.meta.url), "utf8");
    expect(contador).not.toMatch(/console\.|fetch|sql|mensaje|audio|conexion/i);
  });
});

describe("el código de cada conexión", () => {
  const lunes = Date.UTC(2027, 0, 4, 12);

  it("es el mismo todo el día, distinto para cada una y otro al día siguiente", async () => {
    const uno = await codigoDe("clave", "1.1.1.1", lunes);
    expect(await codigoDe("clave", "1.1.1.1", lunes + 5 * HORA)).toBe(uno);
    for (const otro of [codigoDe("clave", "1.1.1.2", lunes), codigoDe("clave", "1.1.1.1", lunes + 24 * HORA), codigoDe("otra", "1.1.1.1", lunes)]) expect(await otro).not.toBe(uno);
  });

  it.each([
    ["190.55.1.23", "190.55.1.23"],
    ["2800:810:5b1:9c2:aaaa:bbbb:cccc:dddd", "2800:810:5b1:9c2"],
    ["2800:0810:05b1:09c2::1", "2800:810:5b1:9c2"],
    ["2800:810::5", "2800:810:0:0"],
    ["::1", "0:0:0:0"],
    ["2800:810:5B1:9C2::", "2800:810:5b1:9c2"],
  ])("de %s mira %s", (conexion, mira) => expect(red(conexion)).toBe(mira));
});

describe("cuando no hay cupo o no se puede contar", () => {
  it("si el contador falla no se gasta nada, y el juego sigue con las sugeridas", async () => {
    const llamada = vi.fn(ia(15));
    caja.contador.apartar = async () => Promise.reject(new Error("se cayó"));
    expect(await escribir("1.1.1.1", llamada)).toBe("sin_ia");
    expect(llamada).not.toHaveBeenCalled();
  });

  it("si falla al anotar, la respuesta llega igual", async () => {
    caja.contador.corregir = async () => Promise.reject(new Error("se cayó"));
    expect(await escribir()).toBe("bien");
  });

  it("si Cloudflare dice que se terminó, vale lo de siempre", async () => {
    expect(await escribir("1.1.1.1", async () => Promise.reject(new SinCupo()))).toBe("sin_ia");
  });

  it("un daño real se detecta igual, aunque esa conexión ya no tenga cupo", async () => {
    await hastaQueNo(() => escribir());
    const respuesta = await atender(pedir("/api/norma", { mensaje: "en mi casa me pegan" }, "1.1.1.1"), { ...comun(), ia: ia(15), instrucciones: null });
    expect(((await respuesta.json()) as { lectura: { alerta: string } }).lectura.alerta).toBe("riesgo");
  });

  it("solo se cree un gasto que sea un número", () => {
    expect([{ usage: { neurons: 2.5 } }, { usage: { neurons: -5 } }, { usage: { neurons: "3" } }, { usage: {} }, null].map(gastoDe)).toEqual([2.5, null, null, null, null]);
  });
});
