import type { Actitud, Suceso } from "../reglas/tipos";
import { charla, interfaz } from "../textos";

export interface Signo {
  // Lo que se ve: +, ++, −, −−…
  simbolo: string;
  // Lo que se lee en voz alta.
  descripcion: string;
  sentido: "sube" | "baja" | "igual";
}

export type Linea =
  | { de: "juli" | "norma" | "narracion"; texto: string }
  | { de: "signos"; entendido: string; norma: Signo; bruno: Signo };

export function signo(quien: "norma" | "bruno", valor: number): Signo {
  const textos = interfaz.signos[quien];
  const nombre = interfaz.personajes[quien];
  if (valor === 0) return { simbolo: "=", descripcion: `${nombre} ${textos.igual}`, sentido: "igual" };

  const fuerza = Math.abs(valor) > 40 ? 3 : Math.abs(valor) > 20 ? 2 : 1;
  const sentido = valor > 0 ? "sube" : "baja";
  const cuanto = interfaz.signos.intensidad[fuerza - 1];
  return {
    simbolo: (valor > 0 ? "+" : "−").repeat(fuerza),
    descripcion: [nombre, textos[sentido], cuanto].filter(Boolean).join(" "),
    sentido,
  };
}

// Pasa lo que decidieron las reglas a lo que se lee en pantalla, en el mismo orden.
export function contar(sucesos: readonly Suceso[], bruno: Actitud, reaccion: string): Linea[] {
  return sucesos.flatMap((suceso): Linea[] => {
    switch (suceso.tipo) {
      case "signos":
        return [
          {
            de: "signos",
            entendido: suceso.hechos.map((hecho) => charla.hechos[hecho]).join(", "),
            norma: signo("norma", suceso.norma),
            bruno: signo("bruno", suceso.bruno),
          },
        ];
      case "reaccion": {
        const pregunta = suceso.pregunta ? charla.preguntas[suceso.pregunta] : "";
        return [{ de: "norma", texto: [reaccion, pregunta].filter(Boolean).join(" ") }];
      }
      case "norma":
        return [{ de: "norma", texto: charla.frasesDeNorma[suceso.frase] }];
      case "escena":
        return [
          {
            de: "narracion",
            texto: suceso.escena === "silueta" ? charla.siluetaDespues[bruno] : charla.escenas[suceso.escena],
          },
        ];
      // El final tiene su propia pantalla.
      case "final":
        return [];
    }
  });
}

export const numero = (valor: number) => (valor > 0 ? `+${valor}` : valor < 0 ? `−${-valor}` : "0");
