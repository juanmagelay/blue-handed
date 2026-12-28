import { describe, expect, it } from "vitest";
import { responder } from "../servidor/rutas";
import { consultarEstado } from "../src/interfaz/estado";
import { base } from "../src/textos/es/base";

const pedir = (ruta: string, opciones?: RequestInit) =>
  responder(new Request("https://juego.prueba" + ruta, opciones));

describe("servidor", () => {
  it("avisa que está listo", async () => {
    const r = pedir("/api/estado");
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ listo: true });
  });

  it("no acepta otra forma de pedido", () => {
    expect(pedir("/api/estado", { method: "POST" }).status).toBe(405);
  });

  it("contesta 404 a lo que no conoce", () => {
    expect(pedir("/api/cualquiera").status).toBe(404);
  });
});

describe("estado en pantalla", () => {
  it("muestra que el servidor responde", async () => {
    const texto = await consultarEstado(async () => pedir("/api/estado"));
    expect(texto).toBe(base.conectado);
  });

  it("no se rompe si el servidor no está", async () => {
    const caido = async () => {
      throw new Error("sin red");
    };
    expect(await consultarEstado(caido)).toBe(base.sinConexion);
  });

  it("no se rompe si contesta algo que no es JSON", async () => {
    expect(await consultarEstado(async () => new Response("<html>"))).toBe(base.sinConexion);
  });
});
