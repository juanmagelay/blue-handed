import type { Manera } from "./motor";

// Cómo habla cada uno. Los cinco salen de las dos voces de alpa-es, una mujer y un varón, cambiando el tono,
// la velocidad y el tamaño de la garganta. No son grabaciones de nadie.

export type QuienHabla = "norma" | "juli" | "bruno" | "sofi" | "seno";

export const MANERAS: Record<QuienHabla | "bruno_grita", Manera> = {
  // Unos 60. Grave, seca y sin apuro. Nunca grita.
  norma: { voz: "female", velocidad: 0.87, tono: -5.2, entonacion: 0.85, talla: 0.94, temblor: 0 },
  // Nerviosa, pero firme.
  juli: { voz: "female", velocidad: 1, tono: 3.6, entonacion: 1.2, talla: 1.15, temblor: 0.18 },
  // Más segura que Juli: más pareja, sin temblar y apenas más grave.
  sofi: { voz: "female", velocidad: 0.97, tono: 2.4, entonacion: 0.95, talla: 1.2, temblor: 0 },
  // Unos 35. Cálida y cansada.
  seno: { voz: "female", velocidad: 0.9, tono: -1.2, entonacion: 1.05, talla: 1, temblor: 0 },
  // Un varón más chico. Habla llorando.
  bruno: { voz: "male", velocidad: 0.92, tono: 12, entonacion: 1.15, talla: 1.34, temblor: 0.55 },
  // A los gritos, sin aturdir.
  bruno_grita: { voz: "male", velocidad: 0.98, tono: 12.8, entonacion: 1.3, talla: 1.34, temblor: 0.3 },
};

export const maneraDe = (quien: QuienHabla, oracion: string): Manera =>
  MANERAS[quien === "bruno" && oracion.includes("!") ? "bruno_grita" : quien];
