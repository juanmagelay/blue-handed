import type { Contador } from "../servidor/cupo";
import { Reparto } from "../servidor/reparto";

// Deja pasar todo, para lo que no prueba el cupo.
export const sinTope: Contador = { apartar: async () => ({ dia: 0, hora: 0 }), corregir: async () => {} };

interface ContadorALaVista {
  ahora: number;
  guardado: Map<string, number>;
  // Todo lo que recibió.
  llegaron: unknown[][];
  // Cuándo dijo que hay que borrar.
  termina: number[];
  anotaciones: number;
  contador: Contador;
}

// El de verdad, con un reloj que se adelanta a mano y a la vista de quien prueba.
export function crearContador(ahora = Date.UTC(2027, 0, 5, 14)): ContadorALaVista {
  const guardado = new Map<string, number>();
  const llegaron: unknown[][] = [];
  const termina: number[] = [];
  const todo: ContadorALaVista = {
    ahora,
    guardado,
    llegaron,
    termina,
    anotaciones: 0,
    contador: {
      async apartar(...datos) {
        llegaron.push(datos);
        return reparto.apartar(...datos, todo.ahora);
      },
      async corregir(...datos) {
        llegaron.push(datos);
        reparto.corregir(...datos);
      },
    },
  };
  const reparto = new Reparto(
    {
      get: (clave) => guardado.get(clave),
      put: (clave, valor) => {
        todo.anotaciones++;
        guardado.set(clave, valor);
      },
    },
    (cuando) => {
      guardado.clear();
      termina.push(cuando);
    },
  );
  return todo;
}
