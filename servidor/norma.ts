import { contextoDe } from "../src/reglas/partida";
import { LECTURA_VACIA } from "../src/reglas/tipos";
import { LARGO_MENSAJE, type FallaDeNorma, type PedidoANorma, type RespuestaDeNorma } from "../src/red/tipos";
import { lector } from "../src/textos";
import { codigoDe, conCupo, type Contador } from "./cupo";
import { contextoDelSello, rehacer, type Sellado } from "./historia";
import { SinCupo, type IA } from "./ia";
import { armarMensajes, temasPara, type Instrucciones } from "./instrucciones";
import { conexionDe, fallar, json, leerDatos, leerPartida, limpiarMensaje, traeDatos } from "./pedido";
import { leerRespuesta } from "./respuesta";
import { sellar } from "./sello";

const TAMANO_MAXIMO = 32_000;

export interface Entorno {
  // Sin IA, el juego sigue con las respuestas sugeridas.
  ia: IA | null;
  instrucciones: Instrucciones | null;
  // Firma los turnos para que el navegador no los pueda inventar.
  clave: string;
  // Límite de pedidos por conexión. Recibe un código, no la dirección.
  permitir: (quien: string) => Promise<boolean>;
  // Lo que se puede gastar del cupo del día.
  contador: Contador;
}

export async function atender(pedido: Request, entorno: Entorno): Promise<Response> {
  if (!traeDatos(pedido)) return fallar("pedido");
  const quien = await codigoDe(entorno.clave, conexionDe(pedido));
  if (!(await entorno.permitir(quien))) return fallar("limite");
  const datos = await leerPedido(pedido);
  if (!datos) return fallar("pedido");
  const resultado = await contestar(datos, entorno, quien);
  return typeof resultado === "string" ? fallar(resultado) : json(resultado);
}

async function contestar(pedido: PedidoANorma, entorno: Entorno, quien: string): Promise<RespuestaDeNorma | FallaDeNorma> {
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
  const { ia } = entorno;
  if (!ia) return "sin_ia";

  const turno = {
    mensajes: entorno.instrucciones ? armarMensajes(entorno.instrucciones, recuerdos, partida, mensaje) : [],
    mensaje,
    temas: temasPara(partida, mensaje),
  };
  const resultado = await conCupo(entorno.contador, quien, "mensaje", async (gastar) => {
    try {
      // Si la respuesta no se puede leer, prueba una vez más.
      for (let intento = 0; intento < 2; intento++) {
        const leida = leerRespuesta(await ia(turno, gastar));
        if (!leida) continue;
        const lectura = lector.corregir(leida.clasificacion, mensaje, contextoDe(partida));
        return await responder({ mensaje, respuesta: lectura.alerta === "riesgo" ? "" : leida.respuesta, lectura });
      }
      return "no_entendio";
    } catch (error) {
      return error instanceof SinCupo ? "sin_ia" : "falla";
    }
  });
  // Es solo para la voz.
  return resultado === "voz_agotada" ? "sin_ia" : resultado;
}

async function leerPedido(pedido: Request): Promise<PedidoANorma | null> {
  const datos = await leerDatos(pedido, TAMANO_MAXIMO);
  const partida = datos && leerPartida(datos);
  if (!partida || typeof datos.mensaje !== "string" || datos.mensaje.length > LARGO_MENSAJE) return null;
  const mensaje = limpiarMensaje(datos.mensaje);
  return mensaje ? { ...partida, mensaje } : null;
}
