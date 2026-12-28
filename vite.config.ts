import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [cloudflare({ viteEnvironment: { name: "servidor" } })],
  server: {
    // Mientras se desarrolla, el navegador solo puede pedir estas carpetas.
    fs: { allow: ["src", "public", "node_modules"] },
  },
});
