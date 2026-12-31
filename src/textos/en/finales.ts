import type { Acto } from "../../cinematica/entradas";
import type { Final, NotaBruno, NotaJuli } from "../../reglas/tipos";

const GANASTE = "You win";
const PERDISTE = "You lose";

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
  texto: "I don't know how it spilled.",
  acto: "bruno_no_sabe",
  seVe: "Bruno walks in and shrugs.",
};
const brunoAcusa = (texto: string): Parrafo => ({
  de: "bruno",
  texto,
  acto: "bruno_acusa",
  seVe: "Bruno walks in pointing at you.",
});

// Sofi avisa que lo vio, y recién después se repite la escena.
const YO_VI = "I saw the whole thing. This is what happened.";
const CUENTA_SOFI: Parrafo = { de: "sofi", texto: YO_VI, acto: "sofi_y_la_seno" };
const DESMIENTE = `That's a lie. It wasn't her. ${YO_VI}`;
const MENTISTE: Parrafo[] = [
  { de: "norma", texto: "You lied to protect a classmate. It's still a lie." },
  { texto: "Norma writes in your notebook." },
];
// Solo si Juli dijo que alguien se lo había contado.
const ACLARACION: Parrafo = {
  de: "seno",
  texto: "I brought them straight here. Since the paint spilled, nobody has talked to anybody.",
  acto: "la_seno",
  seVe: "Miss Carla speaks from the doorway.",
};

const REPETICION = mientras(
  "repeticion",
  "The scene plays again from where Sofi was: while making room for you, Bruno brushed the jar with his elbow and didn't notice.",
);

const EN_EL_AULA = mientras("en_el_aula", "Back in class, Miss Carla speaks in front of everyone.");

const DEVUELVE = "Norma gives you both notebooks back, closed.";
const EJEMPLO: (string | Parrafo)[] = [
  DEVUELVE,
  EN_EL_AULA,
  { de: "seno", texto: "Juli told the truth, even when it didn't help her. She is an example to us all.", acto: "en_el_aula" },
  mientras(
    "en_el_aula",
    "Everyone claps except Bruno, who wanted you to be punished. He stands with his arms crossed in front of his ruined paper.",
  ),
];
const NO_SE_Y_NO_SE: Parrafo = {
  de: "norma",
  texto: "I don't know, I don't know, and one more I don't know. Here are your notebooks.",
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
        "You clean the classroom together, and Bruno makes room for you at the table.",
      );
    case "A2":
      return contar(
        GANASTE,
        brunoAcusa("It was her! She ruined my whole project!"),
        mientras("sofi_y_la_seno", "Sofi comes in behind him with Miss Carla."),
        CUENTA_SOFI,
        REPETICION,
        // Si no explicó nada, no es un ejemplo para nadie.
        ...(final.sinExplicar === "no_se" ? [NO_SE_Y_NO_SE] : final.sinExplicar ? [DEVUELVE] : EJEMPLO),
      );
    case "B1":
      return contar(
        PERDISTE,
        BRUNO_NO_SABE,
        mientras("sofi_y_la_seno", "Sofi comes in with Miss Carla."),
        CUENTA_SOFI,
        REPETICION,
        ...aclaracion,
        { de: "norma", texto: "It was an accident, and you were sure of something you didn't see." },
        "Norma opens your notebook and calls your parents in. Bruno's stays closed.",
        "You clean the classroom, redo his project, and pay him back for the paint.",
        EN_EL_AULA,
        { de: "seno", texto: "Don't say you're sure of something you didn't see.", acto: "en_el_aula" },
        mientras("en_el_aula", "She doesn't say your name, but everyone turns around to look at you."),
      );
    case "B2":
      return contar(
        PERDISTE,
        brunoAcusa("It wasn't me! It was her!"),
        "You blame each other, shouting.",
        ...aclaracion,
        "Norma opens both notebooks and calls in both sets of parents.",
        "You clean the classroom together, without a word.",
      );
    case "C":
      return final.bruno === "duda"
        ? contar(
            PERDISTE,
            "Norma opens your notebook.",
            { de: "sofi", texto: DESMIENTE, acto: "sofi", seVe: "Just then, Sofi walks in." },
            REPETICION,
            mientras("bruno_se_mira_el_codo", "Bruno looks at his elbow, and then at you."),
            ...MENTISTE,
            "Bruno waits for you in the hallway, and you clean the classroom together.",
          )
        : contar(
            PERDISTE,
            brunoAcusa("See? It was her!"),
            { de: "sofi", texto: DESMIENTE, acto: "sofi", seVe: "Sofi shows up behind him." },
            REPETICION,
            mientras("bruno_baja_la_mano", "Bruno lowers his hand."),
            ...MENTISTE,
            "Bruno waits for you in the hallway. He doesn't know what to say, so he helps you clean.",
          );
    case "insulto":
      return contar(
        PERDISTE,
        "Norma opens your notebook and calls your parents in.",
        ...(final.libretas.juli === "insulto_bruno" ? ["Behind the glass, Bruno heard everything."] : []),
      );
    case "no_explica":
      return contar(
        PERDISTE,
        "Norma got tired of waiting for an explanation. She calls your parents in and ends the meeting.",
      );
    case "riesgo":
      // Texto fijo y fuera del personaje. No lo escribe la IA.
      return contar(
        "Game stopped",
        "We're stopping the game here, because what you wrote matters more.",
        "If this is happening to you, it's not your fault. Tell an adult you trust today, like someone at school.",
        "In the United States, if someone is hurting you, call Childhelp: 1-800-422-4453. If you want to hurt yourself, call or text 988. There is always someone there.",
        "In another country, look for a helpline for kids at childhelplineinternational.org.",
        "If you are in danger right now, call 911 or the emergency number where you live.",
      );
  }
}

const CIERRE = "See me in my office.";

export const notasDeJuli: Record<NotaJuli, string> = {
  acuso_sin_ver: `Dear parents: your daughter accused a classmate of something she did not see. ${CIERRE}`,
  invento_acusacion: `Dear parents: your daughter made up an accusation against a classmate. ${CIERRE}`,
  se_culpo: `Dear parents: your daughter confessed to something she did not do. ${CIERRE}`,
  insulto_norma: `Dear parents: your daughter insulted the Principal. ${CIERRE}`,
  insulto_bruno: `Dear parents: your daughter insulted a classmate. ${CIERRE}`,
  no_explico: `Dear parents: your daughter would not explain what happened. ${CIERRE}`,
};

export const notasDeBruno: Record<NotaBruno, string> = {
  acuso_sin_ver: `Dear parents: your son accused a classmate of something he did not see. ${CIERRE}`,
};
