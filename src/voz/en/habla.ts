import type { Habla } from "../habla";
import { abrirDiccionario } from "./diccionario";
import { crearFonemas } from "./fonemas";
import { MANERAS } from "./maneras";
import { crearPalabras } from "./palabras";
import { crearRed } from "./red";
import { SONIDOS } from "./sonidos";

// En inglés las letras no dicen cómo suena una palabra: se busca en un diccionario y, si no está, la adivina una red chica.
export const habla: Habla = {
  sonidos: SONIDOS,
  maneras: MANERAS,
  primera: "Tell me, Juli.",
  async pronunciar(tablas, archivo) {
    const diccionario = await abrirDiccionario(archivo!);
    return crearFonemas(diccionario, crearPalabras(diccionario, crearRed(tablas, diccionario.red)));
  },
};
