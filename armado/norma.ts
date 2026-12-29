import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

// Cómo se llama en Vite el entorno donde corre el servidor.
export const SERVIDOR = "servidor";

export interface Datos {
  // Dónde están las instrucciones de Norma. No están en este repositorio: lo dice CARPETA_DE_NORMA, en el archivo .env.
  carpeta: string | undefined;
  // Las direcciones que usan los modelos de verdad mientras se desarrolla. Al publicar van vacías.
  oidoRemoto: string | null;
  normaRemota: string | null;
  // Para publicar, las instrucciones no pueden faltar. Mientras se desarrolla, el juego anda igual con las respuestas sugeridas.
  obligatorias: boolean;
}

// Le da al servidor las instrucciones de Norma y la clave con la que firma.
export function norma({ carpeta, oidoRemoto, normaRemota, obligatorias }: Datos): Plugin {
  const id = "virtual:norma";
  // Cambia cada vez que se arma el servidor. Solo firma turnos, no protege datos de nadie.
  const clave = randomBytes(32).toString("hex");
  return {
    name: "norma",
    resolveId: (pedido) => (pedido === id ? `\0${id}` : undefined),
    load(pedido) {
      if (pedido !== `\0${id}`) return;
      if (this.environment.name !== SERVIDOR) this.error("Las instrucciones de Norma no pueden llegar al navegador.");
      let instrucciones = null;
      if (carpeta) {
        const [prompt, turnos] = ["prompt-norma.txt", "turnos-norma.json"].map((nombre) => join(carpeta, nombre));
        this.addWatchFile(prompt!);
        this.addWatchFile(turnos!);
        instrucciones = { ...JSON.parse(readFileSync(turnos!, "utf8")), prompt: readFileSync(prompt!, "utf8").trim() };
        if (!instrucciones.prompt) this.error("El archivo con las instrucciones de Norma está vacío.");
      } else if (obligatorias) {
        this.error("Falta CARPETA_DE_NORMA en el archivo .env: Norma no tiene instrucciones y así no se puede publicar.");
      } else {
        this.warn("Falta CARPETA_DE_NORMA: Norma no tiene instrucciones.");
      }
      return `export const instrucciones = ${JSON.stringify(instrucciones)};\nexport const clave = "${clave}";\nexport const oidoRemoto = ${JSON.stringify(oidoRemoto)};\nexport const normaRemota = ${JSON.stringify(normaRemota)};`;
    },
  };
}
