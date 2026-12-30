import despacho from "../grabadas/en/despacho.paq?url";
import final from "../grabadas/en/final.paq?url";
import pasillo from "../grabadas/en/pasillo.paq?url";
import palabras from "../grabadas/en/palabras.dic?url";
import estadounidense from "../grabadas/en/estadounidense.voz?url";
import llanto from "../grabadas/llanto.paq?url";
import type { Voces } from "../habla";

// El llanto de Bruno es el mismo en los dos idiomas.
export const voces: Voces = {
  paquetes: { llanto, pasillo, despacho, final },
  archivos: [estadounidense, palabras],
  locutora: () => new Worker(new URL("./locutora.ts", import.meta.url), { type: "module" }),
};
