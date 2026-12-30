import { defineConfig, loadEnv } from "vite";
import { norma, SERVIDOR } from "./armado/norma.ts";
import { BASE, leerServidor, pagina } from "./armado/pagina.ts";

// Una por idioma: español e inglés.
const PAGINAS = ["index.html", "en/index.html"];

// Mientras se desarrolla, la página y el servidor van juntos.
// Al armar sale solo la página, sin nada del servidor. El servidor se arma con vite.servidor.config.ts.
export default defineConfig(async ({ mode, command, isPreview }) => {
  const leer = (nombre: string) => loadEnv(mode, process.cwd(), nombre)[nombre];

  if (command === "build" || isPreview) {
    const servidor = leerServidor(leer("SERVIDOR_DE_NORMA"));
    return {
      base: BASE,
      define: { "import.meta.env.SERVIDOR": JSON.stringify(servidor ?? "") },
      plugins: [pagina(servidor)],
      build: { rolldownOptions: { input: PAGINAS } },
    };
  }

  // Se carga recién acá: para armar la página no hace falta nada de Cloudflare.
  const { cloudflare } = await import("@cloudflare/vite-plugin");
  return {
    plugins: [
      norma({
        carpeta: leer("CARPETA_DE_NORMA"),
        oidoRemoto: leer("OIDO_DE_PRUEBA") ?? null,
        normaRemota: leer("NORMA_DE_PRUEBA") ?? null,
        obligatorias: false,
      }),
      // Sin conectarse a la cuenta de Cloudflare: no pide iniciar sesión y no puede gastar cupo por ese lado.
      cloudflare({ viteEnvironment: { name: SERVIDOR }, remoteBindings: false }),
    ],
    // Las únicas páginas son las del juego. Sin esto, al arrancar revisa cualquier otra que haya en la carpeta.
    optimizeDeps: { entries: PAGINAS },
    server: {
      // Mientras se desarrolla, el navegador solo puede pedir estas carpetas.
      fs: { allow: ["src", "public", "node_modules"] },
    },
  };
});
