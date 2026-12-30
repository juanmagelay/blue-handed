import { LARGO_MENSAJE, PESO_DE_VOZ, type FallaDeVoz, type HayVoz, type Idioma, type PedidoDeVoz, type RespuestaDeVoz } from "../src/red/tipos";
import { recortar } from "../src/red/recorte";
import { ESCUCHA } from "../src/textos/todos";
import { codigoDe, conCupo, gastoDe, type Contador } from "./cupo";
import { rehacer } from "./historia";
import { SinCupo } from "./ia";
import type { Oido } from "./oido";
import { conexionDe, fallar, json, leerDatos, leerPartida, limpiarMensaje, PESO_DE_PARTIDA, traeDatos } from "./pedido";

// Pasa a texto lo que alguien contestó hablando. El audio puede ser la voz de un chico: está en la memoria
// lo que dura el pedido, y no se guarda ni se anota en ningún lado, tampoco cuando algo falla.

// En base64, cada 3 bytes son 4 letras.
const LARGO_DE_AUDIO = Math.ceil(PESO_DE_VOZ / 3) * 4;
// El audio y los turnos de la partida.
const TAMANO_MAXIMO = LARGO_DE_AUDIO + PESO_DE_PARTIDA;

export interface EntornoDeVoz {
  // Sin esto, el botón del micrófono no aparece.
  oido: Oido | null;
  clave: string;
  // Límite de pedidos por conexión. Recibe un código, no la dirección.
  permitir: (quien: string) => Promise<boolean>;
  // Lo que se puede gastar del cupo del día.
  contador: Contador;
}

export async function atenderVoz(pedido: Request, entorno: EntornoDeVoz): Promise<Response> {
  // El juego pregunta si se puede hablar antes de mostrar el botón. No gasta cupo.
  if (pedido.method === "GET") return json({ hay: entorno.oido !== null } satisfies HayVoz);
  if (!traeDatos(pedido)) return fallar("pedido");
  const quien = await codigoDe(entorno.clave, conexionDe(pedido));
  if (!(await entorno.permitir(quien))) return fallar("limite");
  const datos = await leerPedido(pedido);
  if (!datos) return fallar("pedido");
  const resultado = await escuchar(datos, entorno, quien);
  return typeof resultado === "string" ? fallar(resultado) : json(resultado);
}

async function escuchar(pedido: PedidoDeVoz, entorno: EntornoDeVoz, quien: string): Promise<RespuestaDeVoz | FallaDeVoz> {
  // Solo se escucha a quien está en el medio de una partida posible.
  if (!(await rehacer(entorno.clave, pedido))) return "pedido";
  const { oido } = entorno;
  if (!oido) return "sin_ia";
  return conCupo(entorno.contador, quien, "voz", async (gastar) => {
    try {
      const salida = await oido(pedido.audio, pedido.idioma);
      gastar(gastoDe(salida));
      const texto = leerTranscripcion(salida, pedido.idioma);
      // Nunca vuelve más de lo que entra en un mensaje: no sirve para transcribir otra cosa.
      return texto ? recortar(texto) : "no_entendio";
    } catch (error) {
      return error instanceof SinCupo ? "sin_ia" : "falla";
    }
  });
}

// Whisper contesta algo aunque no haya nadie hablando. Lo que se sabe que inventa no cuenta.
export function leerTranscripcion(salida: unknown, idioma: Idioma): string {
  const { text } = (salida ?? {}) as { text?: unknown };
  if (typeof text !== "string") return "";
  // Más que esto no se dice en unos segundos.
  const texto = ESCUCHA[idioma].quitarInventos(limpiarMensaje(text.slice(0, LARGO_MENSAJE * 10)));
  return /\p{L}{2}/u.test(texto) ? texto : "";
}

async function leerPedido(pedido: Request): Promise<PedidoDeVoz | null> {
  const datos = await leerDatos(pedido, TAMANO_MAXIMO);
  const partida = datos && leerPartida(datos);
  return partida && esAudio(datos.audio) ? { ...partida, audio: datos.audio } : null;
}

// Los dos formatos en los que graban los navegadores, por cómo empieza el archivo.
const ES_WEBM = /^\x1a\x45\xdf\xa3/;
const ES_MP4 = /^[^]{4}ftyp/;

function esAudio(audio: unknown): audio is string {
  if (typeof audio !== "string" || audio.length < 16 || audio.length > LARGO_DE_AUDIO) return false;
  if (audio.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(audio)) return false;
  const empieza = atob(audio.slice(0, 16));
  return ES_WEBM.test(empieza) || ES_MP4.test(empieza);
}
