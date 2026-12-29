import { contextoDe } from "../src/reglas/partida";
import { LECTURA_VACIA } from "../src/reglas/tipos";
import {
  LARGO_MENSAJE,
  MAX_TURNOS,
  type FallaDeNorma,
  type PedidoANorma,
  type RespuestaDeNorma,
  type TurnoPasado,
} from "../src/red/tipos";
import { lector } from "../src/textos";
import { contextoDelSello, rehacer, type Sellado } from "./historia";
import { SinCupo, type IA } from "./ia";
import { armarMensajes, temasPara, type Instrucciones } from "./instrucciones";
import { leerRespuesta } from "./respuesta";
import { sellar } from "./sello";

const TAMANO_MAXIMO = 32_000;

export interface Entorno {
  // Sin IA, el juego sigue con las respuestas sugeridas.
  ia: IA | null;
  instrucciones: Instrucciones | null;
  // Firma los turnos para que el navegador no los pueda inventar.
  clave: string;
  // Límite de pedidos por conexión.
  permitir: (conexion: string) => Promise<boolean>;
}

const ESTADOS: Record<FallaDeNorma, number> = { pedido: 400, limite: 429, no_entendio: 502, falla: 502, sin_ia: 503 };

export async function atender(pedido: Request, entorno: Entorno): Promise<Response> {
  if (pedido.method !== "POST" || !esDelJuego(pedido)) return fallar("pedido");
  if (!(await entorno.permitir(pedido.headers.get("cf-connecting-ip") ?? "local"))) return fallar("limite");
  const datos = await leerPedido(pedido);
  if (!datos) return fallar("pedido");
  const resultado = await contestar(datos, entorno);
  return typeof resultado === "string" ? fallar(resultado) : json(resultado);
}

async function contestar(pedido: PedidoANorma, entorno: Entorno): Promise<RespuestaDeNorma | FallaDeNorma> {
  const { bruno, turnos, mensaje } = pedido;
  const historia = await rehacer(entorno.clave, bruno, turnos);
  if (!historia) return "pedido";
  const { partida, recuerdos } = historia;

  const responder = async (dicho: Sellado): Promise<RespuestaDeNorma> => ({
    lectura: dicho.lectura,
    respuesta: dicho.respuesta,
    sello: await sellar(entorno.clave, contextoDelSello(bruno, turnos), dicho),
  });

  // Un daño real se detecta antes de llamar a la IA, y Norma no contesta.
  if (lector.esRiesgo(mensaje)) {
    return responder({ mensaje, respuesta: "", lectura: { ...LECTURA_VACIA, alerta: "riesgo" } });
  }
  if (!entorno.ia) return "sin_ia";

  const turno = {
    mensajes: entorno.instrucciones ? armarMensajes(entorno.instrucciones, recuerdos, partida, mensaje) : [],
    mensaje,
    temas: temasPara(partida, mensaje),
  };
  try {
    // Si la respuesta no se puede leer, prueba una vez más.
    for (let intento = 0; intento < 2; intento++) {
      const leida = leerRespuesta(await entorno.ia(turno));
      if (!leida) continue;
      const lectura = lector.corregir(leida.clasificacion, mensaje, contextoDe(partida));
      return responder({ mensaje, respuesta: lectura.alerta === "riesgo" ? "" : leida.respuesta, lectura });
    }
    return "no_entendio";
  } catch (error) {
    return error instanceof SinCupo ? "sin_ia" : "falla";
  }
}

// Solo contesta pedidos hechos desde la página del juego.
function esDelJuego(pedido: Request): boolean {
  const origen = pedido.headers.get("origin");
  const sitio = pedido.headers.get("sec-fetch-site");
  return (
    (origen === null || origen === new URL(pedido.url).origin) &&
    (sitio === null || sitio === "same-origin") &&
    (pedido.headers.get("content-type") ?? "").startsWith("application/json")
  );
}

async function leerPedido(pedido: Request): Promise<PedidoANorma | null> {
  if (Number(pedido.headers.get("content-length") ?? 0) > TAMANO_MAXIMO) return null;
  const texto = await pedido.text();
  if (texto.length > TAMANO_MAXIMO) return null;
  let datos: Partial<Record<keyof PedidoANorma, unknown>> | null;
  try {
    datos = JSON.parse(texto);
  } catch {
    return null;
  }
  if (typeof datos !== "object" || datos === null) return null;
  const { bruno, turnos, mensaje } = datos;
  if (bruno !== "duda" && bruno !== "acusa") return null;
  if (!Array.isArray(turnos) || turnos.length > MAX_TURNOS || !turnos.every(esTurno)) return null;
  if (typeof mensaje !== "string" || mensaje.length > LARGO_MENSAJE) return null;
  const limpio = limpiarMensaje(mensaje);
  // Los turnos se arman de nuevo para descartar cualquier dato de más.
  return limpio ? { bruno, turnos: turnos.map(soloLoNecesario), mensaje: limpio } : null;
}

function esTurno(turno: unknown): turno is TurnoPasado {
  if (typeof turno !== "object" || turno === null) return false;
  return typeof ("sugerida" in turno ? turno.sugerida : "sello" in turno ? turno.sello : null) === "string";
}

const soloLoNecesario = (turno: TurnoPasado): TurnoPasado =>
  "sugerida" in turno ? { sugerida: turno.sugerida } : { sello: turno.sello };

// Los corchetes marcan lo que escribe el juego, así que quien juega no los puede usar.
const limpiarMensaje = (mensaje: string) =>
  mensaje
    .replace(/[\p{Cc}[\]]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const fallar = (falla: FallaDeNorma) => json({ falla }, ESTADOS[falla]);

export function json(datos: unknown, status = 200): Response {
  return Response.json(datos, { status, headers: { "cache-control": "no-store" } });
}
