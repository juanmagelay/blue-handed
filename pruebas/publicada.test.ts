import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { SinCupo } from "../servidor/ia";
import { crearIa, MODELO, type Modelos } from "../servidor/ia-cloudflare";
import { atender } from "../servidor/norma";
import { crearOido, MODELO_DE_VOZ } from "../servidor/oido-cloudflare";
import { atenderVoz } from "../servidor/voz";
import { crearContador } from "./contador-de-mentira";

// La versión publicada usa los modelos de Cloudflare. Acá hay uno de mentira: no gasta cupo.

const DICE = JSON.stringify({ respuesta: "¿Y tus manos?", pistas: ["huellas"], sobre_bruno: "nada", se_culpa: false, niega_discusion: false, evade: false, insulto: "nadie", alerta: "ninguna" });
const TURNO = { mensajes: [{ role: "user" as const, content: "hola" }], idioma: "es" as const, mensaje: "hola", temas: [] };
const AUDIO = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(3000, 7)]).toString("base64");
const con = (hacer: () => unknown) => {
  const run = vi.fn<Modelos["run"]>(async () => hacer());
  return { run, modelos: { run } };
};
const sinCupo = () => {
  throw new Error("InferenceUpstreamError: 3036: you have used up your daily free allocation of 10,000 neurons");
};
const pedido = (cuerpo: object) =>
  new Request("https://norma.prueba/", { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": "1.2.3.4" }, body: JSON.stringify({ bruno: "duda", turnos: [], ...cuerpo }) });
const entorno = (caja = crearContador()) => ({ clave: "clave de prueba", permitir: async () => true, contador: caja.contador });

describe("Norma publicada", () => {
  it("le habla a Gemma sin que razone antes", async () => {
    const { run, modelos } = con(() => ({ response: DICE }));
    expect(await crearIa(modelos)(TURNO, () => {})).toBe(DICE);
    const [modelo, entrada] = run.mock.calls[0]!;
    expect(modelo).toBe(MODELO);
    expect(entrada).toEqual({ messages: TURNO.mensajes, max_completion_tokens: 300, chat_template_kwargs: { enable_thinking: false } });
  });

  it("si no contesta, corta a los 13 segundos: entran dos intentos antes de que el navegador se canse", async () => {
    vi.useFakeTimers();
    try {
      let corto = "";
      crearIa(con(() => new Promise(() => {})).modelos)(TURNO, () => {}).catch((error) => (corto = String(error)));
      await vi.advanceTimersByTimeAsync(12_900);
      expect(corto).toBe("");
      await vi.advanceTimersByTimeAsync(200);
      expect(corto).toMatch(/Tardó/);
      // Si contesta, no queda ningún reloj andando.
      await crearIa(con(() => ({ response: DICE })).modelos)(TURNO, () => {});
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("todo lo que gasta pasa por el contador", async () => {
    const caja = crearContador();
    const { run, modelos } = con(() => ({ response: DICE, usage: { prompt_tokens: 1200, completion_tokens: 80 } }));
    const respuesta = await atender(pedido({ mensaje: "la levanté del borde" }), { ...entorno(caja), ia: crearIa(modelos), instrucciones: null });
    expect(respuesta.status).toBe(200);
    expect(run).toHaveBeenCalledOnce();
    expect(caja.llegaron).toHaveLength(2);
    expect(caja.llegaron[1]![3]).toBeCloseTo((1200 * 9091 + 80 * 27273) / 1e6, 5);
  });

  it("distingue quedarse sin cupo de cualquier otra falla, y no muestra el detalle", async () => {
    await expect(crearIa(con(sinCupo).modelos)(TURNO, () => {})).rejects.toBeInstanceOf(SinCupo);
    const contestar = async (hacer: () => unknown) => (await atender(pedido({ mensaje: "hola" }), { ...entorno(), ia: crearIa(con(hacer).modelos), instrucciones: null })).json();
    expect(await contestar(sinCupo)).toEqual({ falla: "sin_ia" });
    expect(await contestar(() => Promise.reject(new Error("3040: Capacity temporarily exceeded, please try again.")))).toEqual({ falla: "falla" });
    expect(await contestar(() => null)).toEqual({ falla: "no_entendio" });
  });
});

describe("la voz publicada", () => {
  it("le manda a Whisper solo el audio y cuenta lo que gastó", async () => {
    const caja = crearContador();
    const { run, modelos } = con(() => ({ text: " No fui yo.", usage: { neurons: 2.3 } }));
    const respuesta = await atenderVoz(pedido({ audio: AUDIO }), { ...entorno(caja), oido: crearOido(modelos) });
    expect(await respuesta.json()).toEqual({ texto: "No fui yo.", cortado: false });
    const [modelo, entrada] = run.mock.calls[0]!;
    expect([modelo, (entrada as { audio: string }).audio]).toEqual([MODELO_DE_VOZ, AUDIO]);
    expect(JSON.stringify(entrada)).not.toMatch(/1\.2\.3\.4/);
    expect(caja.llegaron[1]![3]).toBe(2.3);
  });

  it("si no hay cupo o falla, avisa sin detalles", async () => {
    const contestar = async (hacer: () => unknown) => (await atenderVoz(pedido({ audio: AUDIO }), { ...entorno(), oido: crearOido(con(hacer).modelos) })).json();
    expect(await contestar(sinCupo)).toEqual({ falla: "sin_ia" });
    expect(await contestar(() => Promise.reject(new Error("detalle interno")))).toEqual({ falla: "falla" });
  });
});

describe("qué corre en la versión publicada", () => {
  const servidor = readFileSync(new URL("../servidor/index.ts", import.meta.url), "utf8");
  const [antes, resto] = servidor.split("if (import.meta.env.DEV) {");
  const corte = resto!.indexOf("\n}\n");
  const [desarrollo, despues] = [resto!.slice(0, corte), resto!.slice(corte)];

  it("los modelos de Cloudflare, los dos detrás del contador", () => {
    expect(despues).toMatch(/deDesarrollo \?\? \{ ia: crearIa\(env\.AI\), oido: crearOido\(env\.AI\) \}/);
    expect(despues!.match(/contador \}/g)).toHaveLength(2);
    expect(servidor.match(/env\.AI/g)).toHaveLength(2);
  });

  it("nada de lo que se usa al desarrollar: ni las simuladas ni las direcciones de prueba", () => {
    expect(antes).toMatch(/^let deDesarrollo: \{ ia: IA; oido: Oido \} \| null = null;$/m);
    for (const parte of [antes!.replace(/import \{[^}]*\} from "virtual:norma";/, ""), despues!]) expect(parte).not.toMatch(/-simulad|-remot|Remot[oa]\b|deDesarrollo = /);
    expect(desarrollo).toMatch(/crearIaRemota\(normaRemota\)[^]*crearOidoRemoto\(oidoRemoto\)/);
  });

  it("si alguien corta antes de la respuesta, igual se termina de contar lo que gastó", () => {
    expect(despues).toMatch(/contexto\.waitUntil\(respuesta\);\n\s+return respuesta;/);
  });
});
