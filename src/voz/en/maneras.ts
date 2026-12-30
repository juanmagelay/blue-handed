import type { Maneras } from "../habla";

// Cómo habla cada uno. Los cinco salen de dos voces de tiny-voca, una mujer y un varón. Los números están elegidos para que cada
// personaje tenga la misma altura y el mismo movimiento que en español. No son grabaciones de nadie.
export const MANERAS: Maneras = {
  norma: { voz: "F2", velocidad: 0.82, tono: -11.2, entonacion: 0.59, talla: 0.8, temblor: 0 },
  juli: { voz: "F2", velocidad: 0.92, tono: -2.3, entonacion: 0.95, talla: 0.98, temblor: 0.18 },
  sofi: { voz: "F2", velocidad: 0.9, tono: 1.8, entonacion: 0.6, talla: 1.04, temblor: 0 },
  seno: { voz: "F2", velocidad: 0.86, tono: -6, entonacion: 0.77, talla: 0.86, temblor: 0 },
  bruno: { voz: "M2", velocidad: 0.86, tono: 7.4, entonacion: 1.36, talla: 1.34, temblor: 0.55 },
  bruno_grita: { voz: "M2", velocidad: 0.92, tono: 7.8, entonacion: 1.25, talla: 1.34, temblor: 0.3 },
};
