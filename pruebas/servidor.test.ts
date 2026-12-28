import { describe, expect, it } from "vitest";
import { responder } from "../servidor/rutas";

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
