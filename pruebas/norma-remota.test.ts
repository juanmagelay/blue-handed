import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { gastoDeTexto } from "../servidor/ia-cloudflare";
import { crearIaRemota } from "../servidor/ia-remota";
import { atender } from "../servidor/norma";
import { crearContador } from "./contador-de-mentira";

// Norma con el modelo de verdad, mientras se desarrolla.

afterEach(() => void vi.restoreAllMocks());

const DIRECCION = "https://puente.prueba/clave/norma";
const DICE = JSON.stringify({ respuesta: "¿Y tus manos?", pistas: ["huellas"], sobre_bruno: "nada", se_culpa: false, niega_discusion: false, evade: false, insulto: "nadie", alerta: "ninguna" });
const salida = (texto = DICE, usage: object | undefined = { prompt_tokens: 1200, completion_tokens: 80 }) => ({ salida: { choices: [{ message: { content: texto } }], usage } });
const contestar = (...cuerpos: unknown[]) => {
  let vez = 0;
  return vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(cuerpos[Math.min(vez++, cuerpos.length - 1)]));
};
const instrucciones = {
  prompt: "Sos Norma.",
  temas: { inicio: "a", manos: "b", huellas: "c", pelea: "d", frasco: "e" },
  escenas: { apertura: "f", confirmar: "g", ultima_oportunidad: "h", entonces_quien: "i", ultima_pregunta: "j", no_coincide: "k" },
  preguntar: "{tema}",
  preguntarOtro: "{tema}",
  noPreguntar: "l",
  soloReaccionar: "m",
} as unknown as Parameters<typeof atender>[1]["instrucciones"];
const preguntar = async (caja = crearContador()) => {
  const pedido = new Request("https://juego.prueba/api/norma", {
    method: "POST",
    headers: { "content-type": "application/json", "cf-connecting-ip": "1.2.3.4" },
    body: JSON.stringify({ bruno: "duda", turnos: [], mensaje: "la levanté del borde" }),
  });
  const respuesta = await atender(pedido, { ia: crearIaRemota(DIRECCION), instrucciones, clave: "clave de prueba", permitir: async () => true, contador: caja.contador });
  return (await respuesta.json()) as { falla?: string; respuesta?: string; lectura?: { pistas: string[] } };
};

describe("Norma con el modelo de verdad", () => {
  it("manda solo la charla que armó el servidor, y lee lo que contesta como siempre", async () => {
    const fue = contestar(salida());
    expect(await preguntar()).toMatchObject({ respuesta: "¿Y tus manos?", lectura: { pistas: ["huellas"] } });
    expect(fue).toHaveBeenCalledOnce();
    const [direccion, pedido] = fue.mock.calls[0]!;
    expect(direccion).toBe(DIRECCION);
    const cuerpo = JSON.parse(String(pedido!.body)) as { mensajes: { role: string; content: string }[] };
    expect(Object.keys(cuerpo)).toEqual(["mensajes"]);
    expect(cuerpo.mensajes.map(({ role }) => role)).toEqual(["system", "user"]);
    expect(cuerpo.mensajes[0]!.content).toBe("Sos Norma.");
    expect(cuerpo.mensajes[1]!.content).toMatch(/la levanté del borde$/);
    expect(JSON.stringify([pedido!.headers, cuerpo])).not.toMatch(/1\.2\.3\.4/);
  });

  it("le cuenta al contador lo que gastó, sumando si hubo que preguntar dos veces", async () => {
    const caja = crearContador();
    const corregir = vi.spyOn(caja.contador, "corregir");
    contestar(salida("esto no es lo que se pidió"), salida());
    expect(await preguntar(caja)).toMatchObject({ respuesta: "¿Y tus manos?" });
    const una = (1200 * 9091 + 80 * 27273) / 1e6;
    expect(corregir).toHaveBeenCalledOnce();
    expect(corregir.mock.calls[0]![3]).toBeCloseTo(una * 2, 5);
    expect(una).toBeGreaterThan(12);
    expect(una).toBeLessThan(15);
  });

  it("si no hay cupo, falla o no contesta, avisa lo que corresponde y no muestra el detalle", async () => {
    contestar({ error: "3036: you have used up your daily free allocation" });
    expect(await preguntar()).toEqual({ falla: "sin_ia" });
    contestar({ error: "detalle interno" });
    expect(await preguntar()).toEqual({ falla: "falla" });
    contestar({ salida: null });
    expect(await preguntar()).toEqual({ falla: "no_entendio" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response("No existe", { status: 404 }));
    expect(await preguntar()).toEqual({ falla: "falla" });
  });

  it("calcula el gasto con los tokens solo si no viene en neurons, y si no hay nada no inventa", () => {
    expect(gastoDeTexto({ usage: { neurons: 7, prompt_tokens: 1e6, completion_tokens: 0 } })).toBe(7);
    expect(gastoDeTexto({ usage: { prompt_tokens: 1e6, completion_tokens: 0 } })).toBeCloseTo(9091);
    expect(gastoDeTexto({ usage: { prompt_tokens: 0, completion_tokens: 1e6 } })).toBeCloseTo(27273);
    for (const nada of [null, {}, "texto", { usage: {} }, { usage: { prompt_tokens: 5 } }, { usage: { prompt_tokens: "5", completion_tokens: NaN } }]) expect(gastoDeTexto(nada)).toBeNull();
  });

  it("no llega a la versión publicada", () => {
    const leer = (ruta: string) => readFileSync(new URL(`../${ruta}`, import.meta.url), "utf8");
    expect(leer("vite.config.ts")).toMatch(/command === "serve" \? \(loadEnv\([^)]*\)[^)]*"NORMA_"\)\.NORMA_DE_PRUEBA \?\? null\) : null/);
    const [antes, desarrollo] = leer("servidor/index.ts").split("if (import.meta.env.DEV) {");
    expect(antes!.replace(/import \{[^}]*\} from "virtual:norma";/, "")).not.toMatch(/normaRemota|ia-remota/i);
    expect(antes).toMatch(/^let ia: IA \| null = null;$/m);
    expect(desarrollo).toMatch(/crearIaRemota\(normaRemota\)/);
  });
});
