import { abrir } from "./archivo";
import { maneraDe, type Habla, type QuienHabla } from "./habla";
import { crearMotor } from "./motor";
import type { Sonido } from "./paquete";
import { recortar } from "./recorte";

export type Decir = (quien: QuienHabla, oracion: string) => Sonido;

// De una oración a una voz lista para sonar. Lo usan igual la herramienta que prepara las frases y el juego.
export async function prepararHabla(habla: Habla, [voz, diccionario]: readonly ArrayBuffer[]): Promise<Decir> {
  const { configuracion, tablas } = abrir(voz!);
  const motor = crearMotor(configuracion, tablas, habla.sonidos);
  const fonemas = await habla.pronunciar(tablas, diccionario);
  return (quien, oracion) => recortar(motor.decir(fonemas(oracion), maneraDe(habla.maneras, quien, oracion)).onda);
}
