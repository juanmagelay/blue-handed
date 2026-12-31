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

// Lo primero que dice Bruno al entrar.
const BRUNO_NO_SABE: Parrafo = {
  de: "bruno",
  texto: "No sé cómo se derramó.",
  acto: "bruno_no_sabe",
  seVe: "Bruno entra y levanta los hombros.",
};
const brunoAcusa = (texto: string): Parrafo => ({
  de: "bruno",
  texto,
  acto: "bruno_acusa",
  seVe: "Bruno entra señalándote.",
});

// Sofi avisa que lo vio, y recién después se repite la escena.
const YO_VI = "Yo vi todo como fue. Esto es lo que pasó.";
const CUENTA_SOFI: Parrafo = { de: "sofi", texto: YO_VI, acto: "sofi_y_la_seno" };
const DESMIENTE = `Es mentira. No fue ella. ${YO_VI}`;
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

const EN_EL_AULA = mientras("en_el_aula", "En el aula, la seño habla delante de todos.");

const DEVUELVE = "Norma les devuelve las dos libretas, cerradas.";
const EJEMPLO: (string | Parrafo)[] = [
  DEVUELVE,
  EN_EL_AULA,
  { de: "seno", texto: "Juli dijo la verdad, aunque no le convenía. Es un ejemplo para todos.", acto: "en_el_aula" },
  mientras(
    "en_el_aula",
    "Todos aplauden menos Bruno, que quería que te castigaran. Se queda de brazos cruzados frente a su hoja arruinada.",
  ),
];
const NO_SE_Y_NO_SE: Parrafo = {
  de: "norma",
  texto: "No sé, no sé, y más no sé. Acá están sus libretas.",
  seVe: DEVUELVE,
};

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
        BRUNO_NO_SABE,
        DEVUELVE,
        "Limpian el aula juntos y Bruno te hace lugar en la mesa.",
      );
    case "A2":
      return contar(
        GANASTE,
        brunoAcusa("¡Fue ella! ¡Me arruinó todo el trabajo!"),
        mientras("sofi_y_la_seno", "Detrás llega Sofi con la seño."),
        CUENTA_SOFI,
        REPETICION,
        // Si no explicó nada, no es un ejemplo para nadie.
        ...(final.sinExplicar === "no_se" ? [NO_SE_Y_NO_SE] : final.sinExplicar ? [DEVUELVE] : EJEMPLO),
      );
    case "B1":
      return contar(
        PERDISTE,
        BRUNO_NO_SABE,
        mientras("sofi_y_la_seno", "Llega Sofi con la seño."),
        CUENTA_SOFI,
        REPETICION,
        ...aclaracion,
        { de: "norma", texto: "Fue un accidente, y vos aseguraste algo que no viste." },
        "Norma abre tu libreta y cita a tus padres. La de Bruno queda cerrada.",
        "Limpiás el aula, le rehacés el trabajo y le pagás el acrílico.",
        EN_EL_AULA,
        { de: "seno", texto: "No hay que asegurar lo que uno no vio.", acto: "en_el_aula" },
        mientras("en_el_aula", "No te nombra, pero todos se dan vuelta a mirarte."),
      );
    case "B2":
      return contar(
        PERDISTE,
        brunoAcusa("¡Yo no fui! ¡Fue ella!"),
        "Se acusan a los gritos.",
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
            brunoAcusa("¡Vieron que fue ella!"),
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
