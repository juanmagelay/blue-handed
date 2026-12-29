import { fonemas } from "./fonemas";
import type { Motor } from "./motor";
import { maneraDe, type QuienHabla } from "./personajes";
import type { Sonido } from "./paquete";
import { recortar } from "./recorte";

// De una oración a una voz lista para sonar. Lo usan igual la herramienta que prepara las frases y el juego.
export const decirOracion = (motor: Motor, quien: QuienHabla, oracion: string): Sonido =>
  recortar(motor.decir(fonemas(oracion), maneraDe(quien, oracion)).onda);
