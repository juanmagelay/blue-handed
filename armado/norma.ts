import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { Plugin } from "vite";
import type { Idioma } from "../src/red/tipos.ts";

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

// Lo que Norma sabe y cómo habla, y lo que se le agrega en cada turno.
const ARCHIVOS: Record<Idioma, readonly [string, string]> = {
  es: ["prompt-norma.txt", "turnos-norma.json"],
  en: ["prompt-norma-en.txt", "turnos-norma-en.json"],
};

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
      let instrucciones: Record<string, { prompt: string }> | null = null;
      if (carpeta) {
        instrucciones = {};
        for (const [idioma, nombres] of Object.entries(ARCHIVOS)) {
          const [prompt, turnos] = nombres.map((nombre) => join(carpeta, nombre));
          for (const archivo of [prompt!, turnos!]) {
            // Sin las de un idioma, Norma contestaría en el otro. Mejor que no se arme.
            if (!existsSync(archivo)) this.error(`Falta ${basename(archivo)}: tienen que estar las instrucciones de Norma de los dos idiomas.`);
            this.addWatchFile(archivo);
          }
          const dePrompt = readFileSync(prompt!, "utf8").trim();
          if (!dePrompt) this.error(`El archivo ${basename(prompt!)} está vacío.`);
          instrucciones[idioma] = { ...JSON.parse(readFileSync(turnos!, "utf8")), prompt: dePrompt };
        }
      } else if (obligatorias) {
        this.error("Falta CARPETA_DE_NORMA en el archivo .env: Norma no tiene instrucciones y así no se puede publicar.");
      } else {
        this.warn("Falta CARPETA_DE_NORMA: Norma no tiene instrucciones.");
      }
      return `export const instrucciones = ${JSON.stringify(instrucciones)};\nexport const clave = "${clave}";\nexport const oidoRemoto = ${JSON.stringify(oidoRemoto)};\nexport const normaRemota = ${JSON.stringify(normaRemota)};`;
    },
  };
}
