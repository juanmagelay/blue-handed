import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { IA } from "../servidor/ia";
import { iaSimulada } from "../servidor/ia-simulada";
import type { Oido } from "../servidor/oido";
import { esDeAcaMismo, esDeLaPagina, ORIGEN } from "../servidor/origen";
import { responder, type Rutas } from "../servidor/rutas";
import { RUTA_DE_NORMA, RUTA_DE_VOZ } from "../src/red/tipos";
import { crearContador } from "./contador-de-mentira";

// Quién le puede pedir algo al servidor publicado, y qué le contesta a cada uno.

const SERVIDOR = "https://norma.prueba";
const AUDIO = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(3000, 7)]).toString("base64");
const PARTIDA = { bruno: "duda", turnos: [] };
const CUERPO: Record<string, object> = { [RUTA_DE_NORMA]: { ...PARTIDA, mensaje: "estaba con mi hoja" }, [RUTA_DE_VOZ]: { ...PARTIDA, audio: AUDIO } };
const RUTAS = [RUTA_DE_NORMA, RUTA_DE_VOZ];

const armar = (cambios: { ia?: IA; oido?: Oido; permitir?: () => Promise<boolean> } = {}) => {
  const caja = crearContador();
  const ia = vi.fn<IA>(cambios.ia ?? iaSimulada);
  const oido = vi.fn<Oido>(cambios.oido ?? (async () => ({ text: "No fui yo.", usage: { neurons: 2 } })));
  const permitir = vi.fn(cambios.permitir ?? (async () => true));
  const comun = { clave: "clave de prueba", permitir, contador: caja.contador };
  const rutas: Rutas = { esDelJuego: esDeLaPagina, norma: { ...comun, ia, instrucciones: null }, voz: { ...comun, oido } };
  return { caja, ia, oido, permitir, pedir: (ruta: string, opciones: RequestInit = {}) => responder(new Request(SERVIDOR + ruta, opciones), rutas) };
};
const mensaje = (ruta: string, origen: string | null, mas: Record<string, string> = {}): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json", ...(origen === null ? {} : { origin: origen }), ...mas },
  body: JSON.stringify(CUERPO[ruta]),
});
const permisos = (respuesta: Response) => [...respuesta.headers].filter(([nombre]) => nombre.startsWith("access-control"));

// Parecidas a la del juego, para que ninguna entre por descuido.
const AJENOS = [
  "https://otra.pagina",
  "http://juanmagelay.github.io",
  "https://juanmagelay.github.io:8443",
  "https://juanmagelay.github.io.otra.pagina",
  "https://otra-juanmagelay.github.io",
  "https://github.io",
  "https://JUANMAGELAY.github.io",
  `${ORIGEN}/`,
  `${ORIGEN}, https://otra.pagina`,
  "null",
  "",
  "*",
  SERVIDOR,
  null,
];

describe.each(RUTAS)("%s", (ruta) => {
  it("le contesta a la página del juego, y la deja leer la respuesta", async () => {
    const respuesta = await armar().pedir(ruta, mensaje(ruta, ORIGEN));
    expect(respuesta.status).toBe(200);
    expect(permisos(respuesta)).toEqual([["access-control-allow-origin", ORIGEN]]);
    expect(respuesta.headers.get("vary")).toBe("Origin");
    expect(respuesta.headers.get("cache-control")).toBe("no-store");
  });

  it.each(AJENOS)("a cualquier otra no, y no gasta nada: %s", async (origen) => {
    const { pedir, ia, oido, permitir, caja } = armar();
    const headers: Record<string, string> = origen === null ? {} : { origin: origen };
    for (const opciones of [mensaje(ruta, origen), { method: "OPTIONS", headers }, { headers }]) {
      const respuesta = await pedir(ruta, opciones);
      expect(respuesta.status).toBe(403);
      expect(permisos(respuesta)).toEqual([]);
      expect(await respuesta.json()).toEqual({ falla: "pedido" });
    }
    for (const algo of [ia, oido, permitir]) expect(algo).not.toHaveBeenCalled();
    expect(caja.llegaron).toEqual([]);
  });

  it("contesta la pregunta previa del navegador sin gastar, y no acepta cookies", async () => {
    const { pedir, permitir, caja } = armar();
    const respuesta = await pedir(ruta, { method: "OPTIONS", headers: { origin: ORIGEN, "access-control-request-method": "POST", "access-control-request-headers": "content-type" } });
    expect([respuesta.status, await respuesta.text()]).toEqual([204, ""]);
    expect(Object.fromEntries(permisos(respuesta))).toEqual({
      "access-control-allow-origin": ORIGEN,
      "access-control-allow-methods": ruta === RUTA_DE_VOZ ? "GET, POST" : "POST",
      "access-control-allow-headers": "content-type",
      "access-control-max-age": "7200",
    });
    expect(permitir).not.toHaveBeenCalled();
    expect(caja.llegaron).toEqual([]);
  });

  it("también se puede leer por qué falló, y nunca con detalles", async () => {
    for (const permitir of [async () => false, async () => Promise.reject(new Error("detalle interno"))]) {
      const respuesta = await armar({ permitir }).pedir(ruta, mensaje(ruta, ORIGEN));
      expect([429, 502]).toContain(respuesta.status);
      expect(respuesta.headers.get("access-control-allow-origin")).toBe(ORIGEN);
      expect(await respuesta.text()).toMatch(/^\{"falla":"(?:limite|falla)"\}$/);
    }
  });

  it("no acepta lo que una página puede mandar sin pedir permiso antes, ni otros métodos", async () => {
    const { pedir, ia, oido } = armar();
    for (const tipo of ["text/plain", "application/x-www-form-urlencoded", "multipart/form-data"]) expect((await pedir(ruta, mensaje(ruta, ORIGEN, { "content-type": tipo }))).status).toBe(400);
    for (const method of ["PUT", "DELETE", "PATCH"]) expect((await pedir(ruta, { ...mensaje(ruta, ORIGEN), method })).status).toBe(400);
    expect(ia).not.toHaveBeenCalled();
    expect(oido).not.toHaveBeenCalled();
  });
});

describe("el resto", () => {
  it.each(["/", "/api", "/api/norma/", "/api/otra", "/index.html", "/.env", "/cdn-cgi/", "/api/norma%2f.."])("no existe: %s", async (ruta) => {
    const respuesta = await armar().pedir(ruta, { headers: { origin: ORIGEN } });
    expect(respuesta.status).toBe(404);
    expect(permisos(respuesta)).toEqual([]);
  });

  it("el juego puede preguntar si se puede hablar, sin gastar", async () => {
    const { pedir, caja, oido } = armar();
    const respuesta = await pedir(RUTA_DE_VOZ, { headers: { origin: ORIGEN } });
    expect(await respuesta.json()).toEqual({ hay: true });
    expect(respuesta.headers.get("access-control-allow-origin")).toBe(ORIGEN);
    expect(oido).not.toHaveBeenCalled();
    expect(caja.llegaron).toEqual([]);
  });
});

describe("mientras se desarrolla", () => {
  const pedido = (headers: Record<string, string>) => new Request("http://localhost:5173/api/norma", { headers });

  it("vale solo la misma dirección", () => {
    for (const headers of [{}, { origin: "http://localhost:5173", "sec-fetch-site": "same-origin" }] as Record<string, string>[]) expect(esDeAcaMismo(pedido(headers))).toBe(true);
    for (const headers of [{ origin: "https://otra.pagina" }, { origin: "http://localhost:9999" }, { "sec-fetch-site": "cross-site" }, { "sec-fetch-site": "same-site" }] as Record<string, string>[]) expect(esDeAcaMismo(pedido(headers))).toBe(false);
  });

  it("publicado, eso no corre", () => {
    expect(readFileSync(new URL("../servidor/index.ts", import.meta.url), "utf8")).toMatch(/esDelJuego: import\.meta\.env\.DEV \? esDeAcaMismo : esDeLaPagina,/);
    // La del juego no se salva por venir sin origen ni por decir que es la misma dirección.
    expect(esDeLaPagina(pedido({}))).toBe(false);
    expect(esDeLaPagina(pedido({ origin: "http://localhost:5173", "sec-fetch-site": "same-origin" }))).toBe(false);
  });
});
