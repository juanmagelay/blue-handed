import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig, loadEnv, type Plugin } from "vite";

const SERVIDOR = "servidor";

// Le da al servidor las instrucciones de Norma, que no están en este repositorio.
// CARPETA_DE_NORMA, en el archivo .env, dice dónde buscarlas. Sin eso, el juego anda igual
// con las respuestas sugeridas.
// OIDO_DE_PRUEBA y NORMA_DE_PRUEBA son las direcciones que usan los modelos de verdad mientras se desarrolla.
function norma(carpeta: string | undefined, oidoRemoto: string | null, normaRemota: string | null): Plugin {
  const id = "virtual:norma";
  // Cambia cada vez que se arma el juego. Solo firma turnos, no protege datos de nadie.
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
      } else {
        this.warn("Falta CARPETA_DE_NORMA: Norma no tiene instrucciones.");
      }
      return `export const instrucciones = ${JSON.stringify(instrucciones)};\nexport const clave = "${clave}";\nexport const oidoRemoto = ${JSON.stringify(oidoRemoto)};\nexport const normaRemota = ${JSON.stringify(normaRemota)};`;
    },
  };
}

export default defineConfig(({ mode, command }) => ({
  plugins: [
    norma(
      loadEnv(mode, process.cwd(), "CARPETA_").CARPETA_DE_NORMA,
      command === "serve" ? (loadEnv(mode, process.cwd(), "OIDO_").OIDO_DE_PRUEBA ?? null) : null,
      command === "serve" ? (loadEnv(mode, process.cwd(), "NORMA_").NORMA_DE_PRUEBA ?? null) : null,
    ),
    cloudflare({ viteEnvironment: { name: SERVIDOR } }),
  ],
  // La única página es la del juego. Sin esto, al arrancar revisa cualquier otra que haya en la carpeta.
  optimizeDeps: { entries: "index.html" },
  server: {
    // Mientras se desarrolla, el navegador solo puede pedir estas carpetas.
    fs: { allow: ["src", "public", "node_modules"] },
  },
}));
