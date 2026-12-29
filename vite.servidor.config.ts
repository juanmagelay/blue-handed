import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig, loadEnv } from "vite";
import { norma, SERVIDOR } from "./armado/norma.ts";

// Arma solo el servidor, para publicarlo desde una computadora que tenga las instrucciones de Norma.
export default defineConfig(({ mode }) => ({
  // Desde su carpeta no ve la página, así que no la puede incluir.
  root: "servidor",
  publicDir: false,
  plugins: [
    norma({ carpeta: loadEnv(mode, process.cwd(), "CARPETA_").CARPETA_DE_NORMA, oidoRemoto: null, normaRemota: null, obligatorias: true }),
    cloudflare({ viteEnvironment: { name: SERVIDOR } }),
  ],
}));
