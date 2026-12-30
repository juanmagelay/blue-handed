import despacho from "../grabadas/despacho.paq?url";
import final from "../grabadas/final.paq?url";
import llanto from "../grabadas/llanto.paq?url";
import pasillo from "../grabadas/pasillo.paq?url";
import rioplatense from "../grabadas/rioplatense.voz?url";
import type { Voces } from "../habla";

export const voces: Voces = {
  paquetes: { llanto, pasillo, despacho, final },
  archivos: [rioplatense],
  locutora: () => new Worker(new URL("./locutora.ts", import.meta.url), { type: "module" }),
};
