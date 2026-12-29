import { readdirSync, readFileSync } from "node:fs";

// Los archivos de código de una carpeta del juego, con lo que dicen.
export const fuentes = (carpeta: string): [archivo: string, texto: string][] =>
  readdirSync(new URL(`../${carpeta}`, import.meta.url), { withFileTypes: true }).flatMap((algo) => {
    const ruta = `${carpeta}/${algo.name}`;
    if (algo.isDirectory()) return fuentes(ruta);
    return algo.name.endsWith(".ts") ? [[ruta, readFileSync(new URL(`../${ruta}`, import.meta.url), "utf8")] as [string, string]] : [];
  });
