import { MAX_TURNOS, type FallaDeVoz, type PartidaJugada, type TurnoPasado } from "../src/red/tipos";

// Lo que se controla en cualquier pedido, venga con un mensaje o con una voz.

const ESTADOS: Record<FallaDeVoz, number> = {
  pedido: 400,
  limite: 429,
  no_entendio: 502,
  falla: 502,
  sin_ia: 503,
  pausa: 503,
  voz_agotada: 503,
};

// Lo más que puede pesar un pedido sin contar el audio, en bytes: la partida más larga, con los mensajes más largos.
export const PESO_DE_PARTIDA = 40_000;

export const fallar = (falla: FallaDeVoz) => json({ falla }, ESTADOS[falla]);

export function json(datos: unknown, status = 200): Response {
  return Response.json(datos, { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

// Para contar los pedidos de cada uno. No se guarda.
export const conexionDe = (pedido: Request) => pedido.headers.get("cf-connecting-ip") ?? "local";

// Solo contesta pedidos hechos desde la página del juego.
export function esDelJuego(pedido: Request): boolean {
  const origen = pedido.headers.get("origin");
  const sitio = pedido.headers.get("sec-fetch-site");
  return (origen === null || origen === new URL(pedido.url).origin) && (sitio === null || sitio === "same-origin");
}

// Un navegador no deja que otra página mande JSON sin preguntar antes, y acá nadie le dice que sí.
export const traeDatos = (pedido: Request): boolean =>
  pedido.method === "POST" && esDelJuego(pedido) && (pedido.headers.get("content-type") ?? "").startsWith("application/json");

// Los datos de un pedido, si son un objeto y no pesan más de lo que se dice.
export async function leerDatos(pedido: Request, maximo: number): Promise<Record<string, unknown> | null> {
  const texto = await leerTexto(pedido, maximo);
  if (texto === null) return null;
  try {
    const datos: unknown = JSON.parse(texto);
    return typeof datos === "object" && datos !== null ? (datos as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

// Lee de a partes y deja de leer apenas se pasa: lo que el pedido dice que pesa puede ser mentira.
async function leerTexto(pedido: Request, maximo: number): Promise<string | null> {
  if (Number(pedido.headers.get("content-length") ?? 0) > maximo || !pedido.body) return null;
  const partes = pedido.body.getReader();
  const letras = new TextDecoder();
  let texto = "";
  let pesa = 0;
  for (;;) {
    const { done, value } = await partes.read();
    if (done) return texto + letras.decode();
    pesa += value.byteLength;
    if (pesa > maximo) {
      await partes.cancel();
      return null;
    }
    texto += letras.decode(value, { stream: true });
  }
}

export function leerPartida({ bruno, turnos }: Record<string, unknown>): PartidaJugada | null {
  if (bruno !== "duda" && bruno !== "acusa") return null;
  if (!Array.isArray(turnos) || turnos.length > MAX_TURNOS || !turnos.every(esTurno)) return null;
  // Los turnos se arman de nuevo para descartar cualquier dato de más.
  return { bruno, turnos: turnos.map(soloLoNecesario) };
}

function esTurno(turno: unknown): turno is TurnoPasado {
  if (typeof turno !== "object" || turno === null) return false;
  return typeof ("sugerida" in turno ? turno.sugerida : "sello" in turno ? turno.sello : null) === "string";
}

const soloLoNecesario = (turno: TurnoPasado): TurnoPasado =>
  "sugerida" in turno ? { sugerida: turno.sugerida } : { sello: turno.sello };

// Los corchetes marcan lo que escribe el juego, así que quien juega no los puede usar.
export const limpiarMensaje = (mensaje: string) =>
  mensaje
    .replace(/[\p{Cc}[\]]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
