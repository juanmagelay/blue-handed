import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fuentes } from "./fuentes";

// Lo que el navegador le deja hacer a la página publicada.
const cabeceras = new Map(
  readFileSync("public/_headers", "utf8")
    .split("\n")
    .filter((renglon) => /^ {2}\S/.test(renglon))
    .map((renglon) => [renglon.slice(2, renglon.indexOf(":")), renglon.slice(renglon.indexOf(":") + 2)] as const),
);
const politica = new Map(cabeceras.get("Content-Security-Policy")!.split("; ").map((regla) => [regla.split(" ")[0], regla.split(" ").slice(1).join(" ")]));

describe("las cabeceras de la página", () => {
  it("valen para todos los archivos", () => {
    expect(readFileSync("public/_headers", "utf8")).toMatch(/^\/\*$/m);
  });

  it("no dejan mandar ni pedir nada a otra dirección", () => {
    expect(politica.get("default-src")).toBe("'none'");
    expect(politica.get("connect-src")).toBe("'self'");
    expect(politica.get("form-action")).toBe("'none'");
    for (const [, permitido] of politica) expect(permitido).not.toMatch(/\*|https?:/);
  });

  it("no dejan correr código que no sea del juego", () => {
    expect(politica.get("script-src")).toBe("'self'");
    expect(politica.get("worker-src")).toBe("'self'");
    expect(politica.get("base-uri")).toBe("'none'");
  });

  it("no dejan mostrar el juego adentro de otra página", () => {
    expect(politica.get("frame-ancestors")).toBe("'none'");
  });

  it("dejan usar el micrófono solo al juego, y nada más", () => {
    const permisos = cabeceras.get("Permissions-Policy")!.split(", ");
    expect(permisos).toContain("microphone=(self)");
    for (const permiso of permisos) if (!permiso.startsWith("microphone")) expect(permiso).toMatch(/=\(\)$/);
  });

  it("alcanzan para lo que usa el juego: nada en línea, nada armado como código y ningún archivo de afuera", () => {
    expect(readFileSync("index.html", "utf8")).not.toMatch(/<script(?![^>]*\bsrc="\/)|\son\w+=|https?:/);
    for (const [archivo, texto] of fuentes("src")) {
      expect(texto, archivo).not.toMatch(/\beval\(|new Function\(|createObjectURL|innerHTML|insertAdjacentHTML/);
      expect(texto, archivo).not.toMatch(/(?:fetch|import)\(\s*["'`]https?:/);
    }
  });
});
