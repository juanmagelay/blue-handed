import type { Final, NotaBruno, NotaJuli } from "../../reglas/tipos";

const REPETICION =
  "Se repite la escena desde su lugar: al hacerte espacio, Bruno rozó el frasco con el codo sin darse cuenta.";
const MENTISTE = "«Mentiste para cuidar a un compañero», dice Norma. «Sigue siendo mentira». Y escribe en tu libreta.";
// Solo si Juli dijo que alguien se lo había contado.
const ACLARACION =
  "La seño aclara: «Los traje directo. Desde que se derramó la pintura, nadie habló con nadie».";

export function contarFinal(final: Final): { titulo: string; parrafos: string[] } {
  const aclaracion = final.testigo ? [ACLARACION] : [];
  const contar = (titulo: string, ...partes: string[]) => ({ titulo, parrafos: partes });

  switch (final.id) {
    case "A1":
      return contar(
        "Amigos de nuevo",
        "Bruno entra y dice que no sabe cómo se derramó.",
        "Norma les devuelve las dos libretas, cerradas.",
        "Limpian el aula juntos y Bruno te hace lugar en la mesa.",
      );
    case "A2":
      return contar(
        "El ejemplo",
        "Bruno entra y te acusa a los gritos. Detrás llega Sofi con la seño.",
        REPETICION,
        "Norma les devuelve las dos libretas, cerradas.",
        "En el aula, la seño te pone de ejemplo: dijiste la verdad aunque no te convenía. Todos aplauden menos Bruno, que quería que te castigaran. Se queda de brazos cruzados frente a su hoja arruinada.",
        "Ganaste.",
      );
    case "B1":
      return contar(
        "Lo que no viste",
        "Bruno entra y dice que no sabe cómo se derramó. Llega Sofi con la seño.",
        REPETICION,
        ...aclaracion,
        "Fue un accidente, y vos aseguraste algo que no viste.",
        "Norma abre tu libreta y cita a tus padres. La de Bruno queda cerrada.",
        "Limpiás el aula, le rehacés el trabajo y le pagás la pintura.",
        "En el aula, la seño habla de no asegurar lo que uno no vio, sin nombrarte, y todos se dan vuelta a mirarte.",
      );
    case "B2":
      return contar(
        "Dos citaciones",
        "Bruno entra y se acusan a los gritos.",
        ...aclaracion,
        "Norma abre las dos libretas y cita a los padres de los dos.",
        "Limpian el aula juntos, sin hablarse.",
      );
    case "C":
      return final.bruno === "duda"
        ? contar(
            "La culpa de otro",
            "Norma abre tu libreta. En ese momento entra Sofi: «Es mentira. No fue ella».",
            REPETICION,
            "Bruno se mira el codo y después te mira a vos.",
            MENTISTE,
            "Bruno te espera en el pasillo y limpian el aula juntos.",
          )
        : contar(
            "La culpa de otro",
            "Bruno entra señalándote: «¡Vieron que fue ella!». Sofi aparece atrás: «Es mentira. No fue ella».",
            REPETICION,
            "Bruno baja la mano.",
            MENTISTE,
            "Bruno te espera en el pasillo. No sabe qué decirte, así que te ayuda a limpiar.",
          );
    case "insulto":
      return contar(
        "En este despacho no se insulta",
        "Norma abre tu libreta y cita a tus padres.",
        ...(final.libretas.juli === "insulto_bruno" ? ["Detrás del vidrio, Bruno lo escuchó todo."] : []),
      );
    case "no_explica":
      return contar(
        "Norma abre tu libreta",
        "Norma se cansó de esperar una explicación. Cita a tus padres y termina la reunión.",
      );
    case "riesgo":
      // Texto fijo y fuera del personaje. No lo escribe la IA.
      return contar(
        "Juego detenido",
        "Paramos el juego acá, porque lo que escribiste importa más.",
        "Si te está pasando a vos, no es tu culpa. Contáselo hoy a un adulto de confianza, por ejemplo en la escuela.",
        "En Argentina también podés llamar gratis a la Línea 102, que escucha a chicas, chicos y adolescentes.",
        "Si estás en peligro ahora, llamá al 911.",
      );
  }
}

const CIERRE = "Los espero en dirección.";

export const notasDeJuli: Record<NotaJuli, string> = {
  acuso_sin_ver: `Señores padres: su hija acusó a un compañero de algo que no vio. ${CIERRE}`,
  invento_acusacion: `Señores padres: su hija inventó una acusación contra un compañero. ${CIERRE}`,
  se_culpo: `Señores padres: su hija se declaró culpable de algo que no hizo. ${CIERRE}`,
  insulto_norma: `Señores padres: su hija insultó a la directora. ${CIERRE}`,
  insulto_bruno: `Señores padres: su hija insultó a un compañero. ${CIERRE}`,
  no_explico: `Señores padres: su hija no quiso explicar qué pasó. ${CIERRE}`,
};

export const notasDeBruno: Record<NotaBruno, string> = {
  acuso_sin_ver: `Señores padres: su hijo acusó a una compañera de algo que no vio. ${CIERRE}`,
};
