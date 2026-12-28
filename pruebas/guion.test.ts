import { describe, expect, it } from "vitest";
import {
  contar,
  describir,
  hastaLaPregunta,
  narrar,
  numero,
  partir,
  reaccionDe,
  tonoDelCambio,
  tonoDelValor,
} from "../src/interfaz/guion";
import { empezar, jugar } from "../src/reglas/partida";
import { lecturaSugerida } from "../src/reglas/sugeridas";
import type { Partida, Turno } from "../src/reglas/tipos";
import { charla } from "../src/textos";

const cortas = (texto: string) => texto.length <= 25;

describe("indicadores", () => {
  it("cambian de tono según el valor, con una zona neutra alrededor del cero", () => {
    expect([-100, -21, -20, 0, 20, 21, 100].map(tonoDelValor)).toEqual([
      "negativo",
      "negativo",
      "neutro",
      "neutro",
      "neutro",
      "positivo",
      "positivo",
    ]);
    expect([-5, 0, 5].map(tonoDelCambio)).toEqual(["negativo", "neutro", "positivo"]);
  });

  it("el cambio también se dice con palabras", () => {
    expect(describir("norma", 10)).toBe("Norma confía más un poco");
    expect(describir("norma", -30)).toBe("Norma confía menos");
    expect(describir("bruno", 50)).toBe("Bruno se acerca mucho");
    expect(describir("bruno", 0)).toBe("Bruno sigue igual");
  });

  it("muestran el valor de la partida y cuánto se movió", () => {
    const antes = empezar("duda");
    const turno = jugar(antes, lecturaSugerida("inicio_manos_en_mi_hoja"));
    const { confianza, amistad } = reaccionDe(antes, turno)!.medidas;
    expect(confianza).toEqual({
      valor: turno.partida.confianza,
      cambio: turno.partida.confianza - antes.confianza,
    });
    expect(amistad).toEqual({ valor: turno.partida.amistad, cambio: turno.partida.amistad - antes.amistad });
  });

  it("no adelantan los números del final", () => {
    const [antes, turno] = hastaElFinal();
    const { confianza, amistad } = reaccionDe(antes, turno)!.medidas;
    expect([confianza.valor, amistad.valor]).not.toEqual([turno.partida.confianza, turno.partida.amistad]);
    expect(confianza.valor).toBe(antes.confianza + confianza.cambio);
    expect(amistad.valor).toBe(antes.amistad + amistad.cambio);
  });
});

// Acusa a Bruno y lo confirma: es la partida más corta.
function hastaElFinal(): [Partida, Turno] {
  let antes = empezar("acusa");
  let turno = jugar(antes, lecturaSugerida("inicio_fue_bruno"));
  while (!turno.partida.final) {
    antes = turno.partida;
    turno = jugar(antes, lecturaSugerida("confirmar_si"));
  }
  return [antes, turno];
}

describe("guion", () => {
  const respondida = jugar(empezar("duda"), lecturaSugerida("inicio_manos_en_mi_hoja"));

  it("a una respuesta sugerida le agrega la pregunta siguiente", () => {
    expect(contar(respondida.sucesos, "duda", "Mirá vos.", true)).toEqual([
      { de: "norma", texto: `Mirá vos. ${charla.preguntas.manos}` },
    ]);
  });

  it("a la respuesta de la IA no le agrega nada: ya trae su pregunta", () => {
    expect(contar(respondida.sucesos, "duda", "Mirá vos. ¿Y esas manos?", false)).toEqual([
      { de: "norma", texto: "Mirá vos. ¿Y esas manos?" },
    ]);
  });

  it("cuando acusa, vale la frase fija y no lo que haya dicho la IA", () => {
    const antes = empezar("acusa");
    const turno = jugar(antes, lecturaSugerida("inicio_fue_bruno"));
    const paginas = contar(turno.sucesos, "acusa", "Otra cosa.", false);
    expect(paginas[0]).toEqual({ de: "norma", texto: charla.frasesDeNorma.segura });
    expect(JSON.stringify(paginas)).not.toContain("Otra cosa");
    expect(reaccionDe(antes, turno)?.entendido).toBe(charla.hechos.lo_culpa);
  });
});

describe("páginas", () => {
  it("parte los textos largos sin cortar oraciones ni perder palabras", () => {
    const paginas = partir(charla.loQueViste, (texto) => texto.length <= 120);
    expect(paginas.length).toBeGreaterThan(1);
    expect(paginas.join(" ")).toBe(charla.loQueViste);
    for (const pagina of paginas) expect(pagina).toMatch(/[.!?»]$/);
  });

  it("no corta en las comillas ni en los puntos suspensivos", () => {
    expect(partir("Dice: «Es así. Listo». Y se va...", cortas)).toEqual(["Dice: «Es así. Listo».", "Y se va..."]);
    expect(partir("Sin punto final", cortas)).toEqual(["Sin punto final"]);
    expect(partir("", cortas)).toEqual([]);
  });

  it("una oración que no entra se corta en una coma o entre palabras", () => {
    expect(partir("Bruno entra, mira la hoja y se va.", cortas)).toEqual(["Bruno entra, mira la hoja", "y se va."]);
    expect(partir("Bruno entra al aula, mira la hoja y se va.", cortas)).toEqual([
      "Bruno entra al aula,",
      "mira la hoja y se va.",
    ]);
    expect(partir("Unapalabralarguísimaquenoentra", cortas)).toEqual(["Unapalabralarguísimaquenoentra"]);
  });

  it("la pregunta de Norma queda junto a las respuestas", () => {
    expect(hastaLaPregunta([{ de: "norma", texto: "Ajá. ¿Qué viste?" }])).toEqual({
      paginas: [],
      pregunta: { de: "norma", texto: "Ajá. ¿Qué viste?" },
    });
  });

  it("si después de Norma pasa algo más, repite solo su pregunta", () => {
    const lineas = [{ de: "norma" as const, texto: "Ajá. ¿Qué viste?" }, ...narrar(["Se mueve una sombra."])];
    expect(hastaLaPregunta(lineas)).toEqual({ paginas: lineas, pregunta: { de: "norma", texto: "¿Qué viste?" } });
  });
});

it("los números llevan su signo", () => {
  expect([35, -60, 0].map(numero)).toEqual(["+35", "-60", "0"]);
});
