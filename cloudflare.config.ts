import { bindings, defineConfig, exports } from "cf/config";
import * as entrada from "./servidor/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "blue-handed",
    entrypoint: entrada,
    compatibilityDate: "2026-12-17",
    workersDev: true,
    previewUrls: false,
    env: {
      // Los modelos de Norma y de la voz. Mientras se desarrolla no se usan por acá, así que no gastan ni piden iniciar sesión.
      AI: bindings.ai(),
      // Mensajes escritos por conexión y por minuto. Alcanza para varias personas en la misma red.
      LIMITE: bindings.rateLimit({ namespace: "1", simple: { limit: 30, period: 60 } }),
      // Los hablados se cuentan aparte. Uno lleva por lo menos 12 segundos entre hablar, leer y esperar a Norma,
      // así que alcanza para dos o tres personas hablando a la vez en la misma red.
      LIMITE_DE_VOZ: bindings.rateLimit({ namespace: "2", simple: { limit: 10, period: 60 } }),
    },
    exports: {
      // Cuánto se gastó hoy del cupo de la IA. Guarda números, nunca mensajes ni voces, y se borra todos los días.
      Contador: exports.durableObject({ storage: "sqlite" }),
    },
    // Sin registros: lo que escribe o dice quien juega no se guarda en ningún lado.
    observability: { logs: { enabled: false }, traces: { enabled: false } },
  },
});
