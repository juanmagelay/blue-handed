import { empezar, jugar } from "../src/reglas/partida";
import { lecturaSugerida, sugeridas as opcionesDe, type IdSugerida } from "../src/reglas/sugeridas";
import type { Lectura, Partida, Suceso } from "../src/reglas/tipos";
import type { PartidaJugada } from "../src/red/tipos";
import type { Textos } from "../src/textos/tipos";
import { TEXTOS } from "../src/textos/todos";
import type { Recuerdo } from "./instrucciones";
import { sinPreguntas } from "../src/voz/oraciones";
import { abrirSello } from "./sello";

// Lo que guarda el sello de un mensaje escrito.
export interface Sellado {
  mensaje: string;
  respuesta: string;
  lectura: Lectura;
}

// Cada sello depende de todo lo que pasó antes, y del idioma: uno firmado en español no sirve en una partida en inglés.
export const contextoDelSello = ({ idioma, bruno, turnos }: PartidaJugada) => JSON.stringify([idioma, bruno, turnos]);

// Lo que Norma terminó diciendo en un turno: su reacción o las frases fijas del juego.
function loQueDijo(charla: Textos["charla"], sucesos: readonly Suceso[], reaccion: string, conPregunta: boolean): string {
  return sucesos
    .flatMap((suceso) => {
      if (suceso.tipo === "norma") return [charla.frasesDeNorma[suceso.frase]];
      if (suceso.tipo !== "reaccion") return [];
      if (conPregunta) return suceso.pregunta ? [reaccion, charla.preguntas[suceso.pregunta]] : [reaccion];
      return [suceso.pregunta ? reaccion : sinPreguntas(reaccion)];
    })
    .filter(Boolean)
    .join(" ");
}

// Rehace la partida con las mismas reglas. Si algo no cierra, devuelve null.
export async function rehacer(
  clave: string,
  { idioma, bruno, turnos }: PartidaJugada,
): Promise<{ partida: Partida; recuerdos: Recuerdo[] } | null> {
  const { charla, sugeridas } = TEXTOS[idioma];
  let partida = empezar(bruno);
  const recuerdos: Recuerdo[] = [];

  for (const [i, turno] of turnos.entries()) {
    let dicho: Sellado;
    if ("sugerida" in turno) {
      // Solo valen las que el juego ofrecía en ese momento.
      if (!opcionesDe(partida).includes(turno.sugerida)) return null;
      const { juli, norma = "" } = sugeridas[turno.sugerida as IdSugerida];
      dicho = { mensaje: juli, respuesta: norma, lectura: lecturaSugerida(turno.sugerida) };
    } else {
      const abierto = await abrirSello(clave, contextoDelSello({ idioma, bruno, turnos: turnos.slice(0, i) }), turno.sello);
      if (!abierto) return null;
      dicho = abierto as Sellado;
    }
    const { partida: nueva, sucesos } = jugar(partida, dicho.lectura);
    recuerdos.push({
      antes: partida,
      mensaje: dicho.mensaje,
      respuesta: loQueDijo(charla, sucesos, dicho.respuesta, "sugerida" in turno),
      lectura: dicho.lectura,
    });
    partida = nueva;
  }
  return partida.fase === "fin" ? null : { partida, recuerdos };
}
