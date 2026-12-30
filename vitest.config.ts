import { defineConfig } from "vitest/config";

// Los tests no necesitan el servidor de Cloudflare, así que no cargan su plugin.
export default defineConfig({
  test: { environment: "node", setupFiles: ["pruebas/en-espanol.ts"] },
});
