import { defineConfig } from "cf/config";
import * as entrada from "./servidor/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "manos-azules",
    entrypoint: entrada,
    compatibilityDate: "2026-12-17",
    workersDev: true,
    previewUrls: false,
    // Sin registros: lo que escribe quien juega no se guarda en ningún lado.
    observability: { logs: { enabled: false }, traces: { enabled: false } },
  },
});
