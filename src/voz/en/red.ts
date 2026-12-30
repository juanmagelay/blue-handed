import type { Numeros } from "../cuentas";
import type { Tabla } from "../habla";
import type { Red } from "./diccionario";

// Una red chica que adivina cómo suena una palabra que no está en el diccionario, como un nombre o un invento. Lee las letras
// de ida y de vuelta y contesta en la notación de CMUdict. Sus números vienen en el mismo archivo que la voz.
//
// Es la de tiny-voca (Muhammed Nazeem), licencia Apache 2.0, ver public/voces/LICENCIAS.txt.

const DE_LA_RED = "g2p/";
const sigmoide = (x: number) => 1 / (1 + Math.exp(-x));

export function crearRed(tablas: ReadonlyMap<string, Tabla>, { letras, simbolos, capas, oculta, ancho, lugares }: Red): (palabra: string) => string[] {
  const tabla = (nombre: string): Numeros => {
    const una = tablas.get(DE_LA_RED + nombre);
    if (!una) throw new Error(`Falta la tabla ${nombre}.`);
    return una.datos;
  };

  // Una pasada por la palabra, en un sentido.
  const pasar = (entra: readonly Numeros[], capa: number, alReves: boolean): Numeros[] => {
    const [pesoEntra, pesoAntes, sumaEntra, sumaAntes] = ["weight_ih", "weight_hh", "bias_ih", "bias_hh"].map((parte) =>
      tabla(`gru.${parte}_l${capa}${alReves ? "_reverse" : ""}`),
    ) as [Numeros, Numeros, Numeros, Numeros];
    const sale = new Array<Numeros>(entra.length);
    let antes: Numeros = new Float32Array(oculta);
    for (let paso = 0; paso < entra.length; paso++) {
      const donde = alReves ? entra.length - 1 - paso : paso;
      const x = entra[donde]!;
      const deEntra = porMatriz(pesoEntra, x, sumaEntra);
      const deAntes = porMatriz(pesoAntes, antes, sumaAntes);
      const ahora = new Float32Array(oculta);
      for (let k = 0; k < oculta; k++) {
        const olvida = sigmoide(deEntra[k]! + deAntes[k]!);
        const guarda = sigmoide(deEntra[oculta + k]! + deAntes[oculta + k]!);
        const nuevo = Math.tanh(deEntra[2 * oculta + k]! + olvida * deAntes[2 * oculta + k]!);
        ahora[k] = (1 - guarda) * nuevo + guarda * antes[k]!;
      }
      antes = ahora;
      sale[donde] = ahora;
    }
    return sale;
  };

  return (palabra) => {
    const deLetra = tabla("embed.weight");
    const deLugar = tabla("slot");
    // Cada letra tiene lugar para más de un sonido.
    let x: Numeros[] = [...palabra]
      .map((letra) => letras.indexOf(letra) + 1)
      .filter(Boolean)
      .flatMap((id) => Array.from({ length: lugares }, (_, lugar) => Float32Array.from({ length: ancho }, (_, k) => deLetra[id * ancho + k]! + deLugar[lugar * ancho + k]!)));
    for (let capa = 0; capa < capas; capa++) {
      const ida = pasar(x, capa, false);
      const vuelta = pasar(x, capa, true);
      x = ida.map((uno, i) => Float32Array.from([...uno, ...vuelta[i]!]));
    }
    const adivinados: string[] = [];
    let anterior = 0;
    for (const uno of x) {
      const chances = porMatriz(tabla("out.weight"), uno, tabla("out.bias"));
      const cual = chances.indexOf(chances.reduce((mayor, chance) => Math.max(mayor, chance), -Infinity));
      // El cero es "acá no suena nada", y dos iguales seguidos son el mismo.
      if (cual && cual !== anterior) adivinados.push(simbolos[cual - 1]!);
      anterior = cual;
    }
    return adivinados;
  };
}

function porMatriz(peso: Numeros, x: Numeros, suma: Numeros): Numeros {
  const sale = new Float32Array(suma.length);
  for (let fila = 0; fila < suma.length; fila++) {
    let total = suma[fila]!;
    for (let k = 0; k < x.length; k++) total += peso[fila * x.length + k]! * x[k]!;
    sale[fila] = total;
  }
  return sale;
}
