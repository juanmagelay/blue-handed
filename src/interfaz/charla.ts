import { empezar, jugar } from "../reglas/partida";
import { lecturaSugerida, sugeridas as opcionesDe } from "../reglas/sugeridas";
import { LECTURA_VACIA, type Actitud, type Lectura, type Partida } from "../reglas/tipos";
import { hablarConNorma } from "../red/norma";
import type { TurnoPasado } from "../red/tipos";
import { pasarATexto } from "../red/voz";
import { charla, interfaz, lector, lengua, sugeridas } from "../textos";
import type { Caja } from "./caja";
import type { Escena } from "./escena";
import type { Indicadores } from "./indicadores";
import { traerVoces } from "./voces";
import { contar, enElDespacho, hastaLaPregunta, narrar, reaccionDe, yaPreguntado, type Pagina } from "./guion";

// La charla con Norma, hasta que la partida termina.
export async function charlar(
  caja: Caja,
  escena: Escena,
  indicadores: Indicadores,
  bruno: Actitud,
  // Si se puede contestar hablando. Se puede saber recién en el medio de la charla.
  sePuedeHablar: () => boolean,
): Promise<Partida> {
  const { idioma } = lengua;
  let partida = empezar(bruno);
  const turnos: TurnoPasado[] = [];
  let escribir = true;
  let borrador = "";

  void traerVoces("final");
  escena.ir("despacho", interfaz.lugares.despacho);
  escena.acomodar(partida);
  indicadores.empezar(bruno);
  let { paginas, pregunta } = hastaLaPregunta(enElDespacho(bruno));

  // Aplica lo que se entendió y prepara lo que sigue.
  const avanzar = (lectura: Lectura, dijoNorma: string, conPregunta: boolean) => {
    const turno = jugar(partida, lectura);
    const reaccion = reaccionDe(partida, turno);
    partida = turno.partida;
    escena.reaccionar(reaccion);
    escena.acomodar(partida, reaccion?.medidas.confianza.cambio);
    indicadores.mover(reaccion?.medidas ?? null);
    return contar(turno.sucesos, bruno, dijoNorma, conPregunta);
  };

  for (;;) {
    await caja.leer(paginas);
    const eleccion = await caja.preguntar(pregunta, {
      sugeridas: opcionesDe(partida),
      escribir,
      borrador,
      oir: sePuedeHablar() ? (audio, corte) => pasarATexto({ idioma, bruno, turnos }, audio, corte) : null,
    });
    borrador = "";
    let lineas: Pagina[];

    // El cupo es el mismo para hablar que para escribir.
    if ("sinIa" in eleccion) {
      escribir = false;
      paginas = narrar([interfaz.fallas[eleccion.sinIa]]);
      pregunta = yaPreguntado(pregunta);
      continue;
    }
    if ("sugerida" in eleccion) {
      const id = eleccion.sugerida;
      lineas = avanzar(lecturaSugerida(id), sugeridas[id].norma ?? "", true);
      turnos.push(eleccion);
    } else if (lector.esRiesgo(eleccion.mensaje)) {
      // Se detecta acá mismo: funciona sin conexión y el mensaje no sale del navegador.
      lineas = avanzar({ ...LECTURA_VACIA, alerta: "riesgo" }, "", false);
    } else {
      escena.reaccionar(null);
      indicadores.mover(null);
      caja.esperar(charla.espera);
      const respuesta = await hablarConNorma({ idioma, bruno, turnos, mensaje: eleccion.mensaje });
      if ("falla" in respuesta) {
        // El turno no se pierde, y lo escrito tampoco.
        borrador = eleccion.mensaje;
        paginas = [];
        if (respuesta.falla === "no_entendio") {
          pregunta = { de: "norma", texto: charla.noSeEntendio };
          continue;
        }
        if (respuesta.falla === "sin_ia" || respuesta.falla === "pausa") escribir = false;
        paginas = narrar([interfaz.fallas[respuesta.falla]]);
        pregunta = yaPreguntado(pregunta);
        continue;
      }
      lineas = avanzar(respuesta.lectura, respuesta.respuesta, false);
      turnos.push({ sello: respuesta.sello });
    }

    if (partida.final) {
      if (partida.final.id !== "riesgo") await caja.leer(lineas);
      return partida;
    }
    ({ paginas, pregunta } = hastaLaPregunta(lineas));
  }
}
