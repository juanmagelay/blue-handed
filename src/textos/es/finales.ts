import type { Acto } from "../../cinematica/entradas";
import type { Final, NotaBruno, NotaJuli } from "../../reglas/tipos";

const GANASTE = "Ganaste";
const PERDISTE = "Perdiste";

// Lo que se lee, y qué se ve mientras tanto si alguien entra. Si lo dice alguien, va con su nombre.
interface Parrafo {
  texto: string;
  acto?: Acto;
  de?: "norma" | "bruno" | "sofi" | "seno";
  // Lo que hace quien habla se ve. Solo lo dice el lector de pantalla.
  seVe?: string;
}
const mientras = (acto: Acto, texto: string): Parrafo => ({ texto, acto });

const DESMIENTE = "Es mentira. No fue ella.";
const MENTISTE: Parrafo[] = [
  { de: "norma", texto: "Mentiste para cuidar a un compañero. Sigue siendo mentira." },
  { texto: "Norma escribe en tu libreta." },
];
// Solo si Juli dijo que alguien se lo había contado.
const ACLARACION: Parrafo = {
  de: "seno",
  texto: "Los traje directo. Desde que se derramó el acrílico, nadie habló con nadie.",
  acto: "la_seno",
  seVe: "La seño habla desde la puerta.",
};

const REPETICION = mientras(
  "repeticion",
  "Se repite la escena desde su lugar: al hacerte espacio, Bruno rozó el frasco con el codo sin darse cuenta.",
);

export function contarFinal(final: Final): { titulo: string; parrafos: Parrafo[] } {
  const aclaracion = final.testigo ? [ACLARACION] : [];
  const contar = (titulo: string, ...partes: (string | Parrafo)[]) => ({
    titulo,
    parrafos: partes.map((parte) => (typeof parte === "string" ? { texto: parte } : parte)),
  });

  switch (final.id) {
    case "A1":
      return contar(
        GANASTE,
        mientras("bruno_no_sabe", "Bruno entra y dice que no sabe cómo se derramó."),
        "Norma les devuelve las dos libretas, cerradas.",
        "Limpian el aula juntos y Bruno te hace lugar en la mesa.",
      );
    case "A2":
      return contar(
        GANASTE,
        mientras("bruno_acusa", "Bruno entra y te acusa a los gritos."),
        mientras("sofi_y_la_seno", "Detrás llega Sofi con la seño."),
        REPETICION,
        "Norma les devuelve las dos libretas, cerradas.",
        "En el aula, la seño te pone de ejemplo: dijiste la verdad aunque no te convenía. Todos aplauden menos Bruno, que quería que te castigaran. Se queda de brazos cruzados frente a su hoja arruinada.",
      );
    case "B1":
      return contar(
        PERDISTE,
        mientras("bruno_no_sabe", "Bruno entra y dice que no sabe cómo se derramó."),
        mientras("sofi_y_la_seno", "Llega Sofi con la seño."),
        REPETICION,
        ...aclaracion,
        "Fue un accidente, y vos aseguraste algo que no viste.",
        "Norma abre tu libreta y cita a tus padres. La de Bruno queda cerrada.",
        "Limpiás el aula, le rehacés el trabajo y le pagás el acrílico.",
        "En el aula, la seño habla de no asegurar lo que uno no vio, sin nombrarte, y todos se dan vuelta a mirarte.",
      );
    case "B2":
      return contar(
        PERDISTE,
        mientras("bruno_acusa", "Bruno entra y se acusan a los gritos."),
        ...aclaracion,
        "Norma abre las dos libretas y cita a los padres de los dos.",
        "Limpian el aula juntos, sin hablarse.",
      );
    case "C":
      return final.bruno === "duda"
        ? contar(
            PERDISTE,
            "Norma abre tu libreta.",
            { de: "sofi", texto: DESMIENTE, acto: "sofi", seVe: "En ese momento entra Sofi." },
            REPETICION,
            mientras("bruno_se_mira_el_codo", "Bruno se mira el codo y después te mira a vos."),
            ...MENTISTE,
            "Bruno te espera en el pasillo y limpian el aula juntos.",
          )
        : contar(
            PERDISTE,
            { de: "bruno", texto: "¡Vieron que fue ella!", acto: "bruno_acusa", seVe: "Bruno entra señalándote." },
            { de: "sofi", texto: DESMIENTE, acto: "sofi", seVe: "Sofi aparece atrás." },
            REPETICION,
            mientras("bruno_baja_la_mano", "Bruno baja la mano."),
            ...MENTISTE,
            "Bruno te espera en el pasillo. No sabe qué decirte, así que te ayuda a limpiar.",
          );
    case "insulto":
      return contar(
        PERDISTE,
        "Norma abre tu libreta y cita a tus padres.",
        ...(final.libretas.juli === "insulto_bruno" ? ["Detrás del vidrio, Bruno lo escuchó todo."] : []),
      );
    case "no_explica":
      return contar(
        PERDISTE,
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
  insulto_norma: `Señores padres: su hija insultó a la Directora. ${CIERRE}`,
  insulto_bruno: `Señores padres: su hija insultó a un compañero. ${CIERRE}`,
  no_explico: `Señores padres: su hija no quiso explicar qué pasó. ${CIERRE}`,
};

export const notasDeBruno: Record<NotaBruno, string> = {
  acuso_sin_ver: `Señores padres: su hijo acusó a una compañera de algo que no vio. ${CIERRE}`,
};
