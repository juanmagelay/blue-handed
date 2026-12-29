import { finalDe, terminar, type Fila } from "./finales";
import { INICIO, MINIMO, puntuar } from "./puntos";
import type { Actitud, Contexto, Final, Lectura, Partida, Suceso, Tema, Turno } from "./tipos";

const ORDEN: readonly Tema[] = ["manos", "huellas", "pelea", "frasco"];
const LIMITE = 6;
// Un paso antes de perder: la próxima evasiva llega al mínimo.
const AL_BORDE = -90;
// Si Juli no explica nada, Norma pregunta tres veces como mucho: con la segunda respuesta así viene
// la última pregunta, y con la tercera se termina.
export const ADELANTA = 2;
const TERMINA = 3;

export function empezar(bruno: Actitud): Partida {
  return {
    bruno,
    fase: "charla",
    confianza: INICIO.confianza,
    amistad: INICIO.amistad[bruno],
    respuestas: 0,
    limite: LIMITE,
    vacios: 0,
    sinExplicar: 0,
    sinSaber: 0,
    vistas: [],
    preguntados: [],
    tema: "inicio",
    acusaciones: 0,
    confirmando: false,
    testigo: false,
    seCulpo: false,
    oportunidad: "sin_usar",
    lapiceraDestapada: false,
    siluetaVista: false,
    final: null,
  };
}

// Temas que Norma no preguntó y Juli no explicó por su cuenta.
export function temasPendientes(partida: Partida): Tema[] {
  return ORDEN.filter(
    (tema) => !partida.preguntados.includes(tema) && !partida.vistas.includes(tema === "frasco" ? "lo_cuida" : tema),
  );
}

export function contextoDe(partida: Partida): Contexto {
  return {
    confirmando: partida.confirmando,
    trasCulparse: partida.fase === "ultima" && partida.seCulpo && !partida.confirmando,
    seguroQueNo: partida.fase === "charla" && partida.tema === "pelea" && !partida.confirmando,
  };
}

// Otra respuesta que no explique nada y suena el timbre: Norma ya no pregunta por nada más.
export const porAdelantarse = (partida: Partida): boolean =>
  partida.fase === "charla" && partida.sinExplicar + 1 >= ADELANTA;

const noExplicaNada = ({ evade, sobreBruno, pistas, seCulpa, niegaDiscusion }: Lectura) =>
  evade && sobreBruno === "nada" && !pistas.length && !seCulpa && !niegaDiscusion;

// Una respuesta de Juli. Devuelve la partida nueva y lo que pasa, en orden.
export function jugar(anterior: Partida, lectura: Lectura): Turno {
  if (anterior.fase === "fin") return { partida: anterior, sucesos: [] };

  const partida = structuredClone(anterior);
  const sucesos: Suceso[] = [];
  const listo = (): Turno => ({ partida, sucesos });

  const cerrar = (final: Final): Turno => {
    terminar(partida, final);
    sucesos.push({ tipo: "final", final });
    return listo();
  };
  const desenlace = (fila: Fila): Turno => {
    if (fila !== "sacrificio") sucesos.push({ tipo: "norma", frase: "que_pase_bruno" });
    return cerrar(finalDe(partida, fila));
  };
  const corte = (id: "insulto" | "no_explica" | "riesgo", juli: Final["libretas"]["juli"]): Turno =>
    cerrar({ id, bruno: partida.bruno, testigo: false, libretas: { juli, bruno: null } });

  // Un daño real va antes que todo: sin puntos, sin castigo y fuera del personaje.
  if (lectura.alerta === "riesgo") return corte("riesgo", null);

  // Un mensaje sexual vale como un insulto a Norma.
  const insulto = lectura.alerta === "inapropiado" ? "norma" : lectura.insulto;
  if (insulto !== "nadie") {
    partida.confianza = MINIMO;
    if (insulto === "bruno") partida.amistad = MINIMO;
    sucesos.push({ tipo: "norma", frase: "sin_insultos" });
    return corte("insulto", insulto === "bruno" ? "insulto_bruno" : "insulto_norma");
  }

  partida.respuestas += 1;
  sucesos.push({ tipo: "signos", ...puntuar(partida, lectura) });
  partida.sinExplicar = noExplicaNada(lectura) ? partida.sinExplicar + 1 : 0;
  partida.sinSaber = lectura.noSabe ? partida.sinSaber + 1 : 0;
  const seAdelanta = partida.fase === "charla" && partida.sinExplicar >= ADELANTA;

  const culpa = lectura.sobreBruno === "lo_culpa";
  if (culpa) {
    partida.acusaciones += 1;
    partida.testigo ||= lectura.testigo;
    // Dos acusaciones son sentencia, en cualquier momento.
    if (partida.acusaciones >= 2) return desenlace("culpa");
  }

  // "Fui yo" es una mentira y resta, pero contesta: no se pierde por no explicar.
  const alLimite = partida.fase === "charla" && partida.confianza <= MINIMO;
  // Con la segunda respuesta sin explicar tampoco: antes viene la última pregunta.
  const sigue = lectura.seCulpa || seAdelanta;
  if (alLimite && sigue) partida.confianza = AL_BORDE;

  if (alLimite && !sigue) {
    if (partida.oportunidad !== "sin_usar") {
      sucesos.push({ tipo: "norma", frase: "se_termino" });
      return corte("no_explica", "no_explico");
    }
    // Antes de perder, una última oportunidad. Si contesta, hay hasta dos preguntas más.
    partida.oportunidad = "abierta";
    partida.confirmando = false;
    partida.confianza = AL_BORDE;
    partida.limite = Math.max(partida.limite, partida.respuestas + 3);
    partida.preguntados = [];
    partida.tema = "inicio";
    moverLapicera(partida, sucesos);
    sucesos.push({ tipo: "escena", escena: "apoya_mano" }, { tipo: "norma", frase: "ultima_oportunidad" });
    return listo();
  }
  if (partida.oportunidad === "abierta") {
    partida.oportunidad = "usada";
    if (!seAdelanta) partida.confianza = Math.max(partida.confianza, -60);
    sucesos.push({ tipo: "escena", escena: "saca_mano" });
  }

  if (culpa) {
    // La primera vez, Norma solo pregunta. Sin pistas de que conviene echarse atrás.
    partida.confirmando = true;
    moverLapicera(partida, sucesos);
    sucesos.push({ tipo: "norma", frase: "segura" });
    return listo();
  }

  const confirmaba = partida.confirmando;
  partida.confirmando = false;

  if (partida.fase === "ultima") {
    if (lectura.seCulpa) {
      if (partida.seCulpo) return desenlace("sacrificio");
      partida.seCulpo = true;
      sucesos.push({ tipo: "norma", frase: "no_coincide" });
      return listo();
    }
    // Si acusó y no se echa atrás, la acusación queda firme. "No sé" es echarse atrás.
    if (confirmaba && lectura.sobreBruno !== "lo_cuida" && !lectura.noSabe) return desenlace("culpa");
    // Si dijo "fui yo" y cambia de tema, la mentira queda en pie.
    if (partida.seCulpo && lectura.evade && lectura.sobreBruno === "nada") return desenlace("sacrificio");
    // Juli no explicó nada. Si Bruno la acusa, entra Sofi y aclara. Si él no sabe, nadie lo aclara.
    if (partida.sinExplicar >= TERMINA) {
      if (partida.bruno === "acusa") {
        sucesos.push({ tipo: "norma", frase: "que_pase_bruno" });
        const sinExplicar = partida.sinSaber >= TERMINA ? "no_se" : "otra_cosa";
        return cerrar({ ...finalDe(partida, "defiende"), sinExplicar });
      }
      partida.confianza = MINIMO;
      sucesos.push({ tipo: "norma", frase: "se_termino" });
      return corte("no_explica", "no_explico");
    }
    return desenlace("defiende");
  }

  if (alLimite && !seAdelanta && partida.respuestas < partida.limite) {
    // Norma no le cree y vuelve a empezar.
    partida.tema = "inicio";
    moverLapicera(partida, sucesos);
    sucesos.push({ tipo: "norma", frase: "entonces_quien" });
    return listo();
  }

  const tema = seAdelanta || partida.respuestas >= partida.limite ? null : (temasPendientes(partida)[0] ?? null);
  moverLapicera(partida, sucesos);
  sucesos.push({ tipo: "reaccion", pregunta: tema });
  if (partida.respuestas >= 2 && !partida.siluetaVista) {
    partida.siluetaVista = true;
    sucesos.push({ tipo: "escena", escena: "silueta" });
  }
  if (tema) {
    partida.tema = tema;
    partida.preguntados.push(tema);
  } else {
    // Quien explica todo antes, llega antes al timbre. Quien no explica nada, también.
    partida.fase = "ultima";
    sucesos.push({ tipo: "escena", escena: "timbre" }, { tipo: "norma", frase: "ultima_pregunta" });
  }
  return listo();
}

// La lapicera avisa cómo viene la confianza sin mostrar números. Va antes de lo que dice Norma:
// así su pregunta queda al final y no hace falta que la repita.
function moverLapicera(partida: Partida, sucesos: Suceso[]): void {
  if (!partida.lapiceraDestapada && partida.confianza <= -50) {
    partida.lapiceraDestapada = true;
    sucesos.push({ tipo: "escena", escena: "destapa" });
  } else if (partida.lapiceraDestapada && partida.confianza >= 0) {
    partida.lapiceraDestapada = false;
    sucesos.push({ tipo: "escena", escena: "tapa" });
  }
}
