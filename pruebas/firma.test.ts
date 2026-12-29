import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { crearFirma } from "../src/interfaz/firma";
import { interfaz } from "../src/textos";
import { renglonesDe } from "./letra";
import { pagina, type Elemento } from "./pantalla-de-mentira";

const { autor } = interfaz.inicio;
const leer = (ruta: string) => readFileSync(new URL(`../${ruta}`, import.meta.url), "utf8");
const armar = () => crearFirma() as unknown as Elemento;

beforeEach(() => void vi.stubGlobal("document", pagina));

describe("quién hizo el juego", () => {
  it("se lee entero, y el link es solo el nombre", () => {
    expect(armar().textContent).toBe("Hecho por Juan Manuel Gelay.");
    const [link, ...otros] = armar().hijos.filter((hijo) => typeof hijo !== "string") as Elemento[];
    expect(otros).toEqual([]);
    expect([link!.etiqueta, link!.textContent]).toEqual(["a", "Juan Manuel Gelay"]);
  });

  it("lleva al portfolio, en la misma pestaña, y no muestra un mail", () => {
    const link = armar().hijos[1] as Elemento;
    expect([link.getAttribute("href"), link.getAttribute("target")]).toEqual(["https://juanmagelay.github.io/", null]);
    expect(Object.values(autor).join("")).not.toMatch(/@|mailto:/);
  });

  it("va solo en la primera pantalla, debajo de Empezar", () => {
    expect(leer("src/interfaz/juego.ts").match(/crearFirma\(\)/g)).toHaveLength(1);
    expect(leer("src/interfaz/caja.ts")).toMatch(/\{ class: "aviso" \}, aviso\), opcion, debajo\)/);
  });

  it("entra en un renglón en el celular más chico, y el nombre se puede tocar con el dedo", () => {
    expect(renglonesDe(armar().textContent, 16, 320 - 2 * (16 + 7 + 16))).toBe(1);
    const css = leer("src/interfaz/estilos.css");
    const padding = Number(/\.firma a \{[^}]*padding: (\d+)px 0/.exec(css)![1]);
    const alrededor = Number(/\.firma a::after \{[^}]*inset: -(\d+)px/.exec(css)![1]);
    expect(16 * 1.25 + 2 * (padding + alrededor)).toBeGreaterThanOrEqual(44);
  });
});
