import { RUTA_DE_NORMA, RUTA_DE_VOZ } from "../src/red/tipos";
import { atender, type Entorno } from "./norma";
import { fallar, json } from "./pedido";
import { atenderVoz, type EntornoDeVoz } from "./voz";

// Lo único que contesta el servidor, y cómo se puede pedir.
const METODOS = new Map([
  [RUTA_DE_NORMA, "POST"],
  [RUTA_DE_VOZ, "GET, POST"],
]);
// Cuánto se acuerda el navegador de que tiene permiso, en segundos. Así no pregunta antes de cada mensaje.
const RECORDAR = "7200";

export interface Rutas {
  esDelJuego: (pedido: Request) => boolean;
  norma: Entorno;
  voz: EntornoDeVoz;
}

// Nunca lanza un error: si algo sale mal, contesta que falló y no da detalles.
export async function responder(pedido: Request, { esDelJuego, norma, voz }: Rutas): Promise<Response> {
  const { pathname } = new URL(pedido.url);
  const metodos = METODOS.get(pathname);
  if (!metodos) return json({ falla: "pedido" }, 404);
  // Va antes que todo: lo que no viene del juego no llega ni a contarse.
  if (!esDelJuego(pedido)) return json({ falla: "pedido" }, 403);
  if (pedido.method === "OPTIONS") {
    const permiso = { "access-control-allow-methods": metodos, "access-control-allow-headers": "content-type", "access-control-max-age": RECORDAR };
    return conPermiso(pedido, new Response(null, { status: 204, headers: permiso }));
  }
  try {
    return conPermiso(pedido, await (pathname === RUTA_DE_NORMA ? atender(pedido, norma) : atenderVoz(pedido, voz)));
  } catch {
    return conPermiso(pedido, fallar("falla"));
  }
}

// Le dice al navegador que esa página puede leer la respuesta. Llega acá solo si es la del juego, y nunca con permiso para mandar datos de sesión.
function conPermiso(pedido: Request, respuesta: Response): Response {
  const origen = pedido.headers.get("origin");
  if (origen !== null) respuesta.headers.set("access-control-allow-origin", origen);
  respuesta.headers.set("vary", "Origin");
  return respuesta;
}
