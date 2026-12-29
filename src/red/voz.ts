import { recortar } from "./recorte";
import { EN_TODOS, SERVIDOR } from "./servidor";
import { RUTA_DE_VOZ, type FallaDeVoz, type HayVoz, type PartidaJugada, type PedidoDeVoz, type RespuestaDeVoz } from "./tipos";

// Pregunta si del otro lado hay quien pase la voz a texto. No gasta cupo. Ante la duda, no.
export async function hayVoz(): Promise<boolean> {
  if (SERVIDOR === null) return false;
  try {
    const respuesta = await fetch(SERVIDOR + RUTA_DE_VOZ, { ...EN_TODOS, signal: AbortSignal.timeout(10_000) });
    return respuesta.ok && ((await respuesta.json()) as HayVoz).hay === true;
  } catch {
    return false;
  }
}

// Manda el audio y trae lo que se dijo. Nunca lanza un error: si algo sale mal, dice qué.
export async function pasarATexto(partida: PartidaJugada, audio: Blob, corte: AbortSignal): Promise<RespuestaDeVoz | { falla: FallaDeVoz }> {
  if (SERVIDOR === null) return { falla: "sin_ia" };
  try {
    const respuesta = await fetch(SERVIDOR + RUTA_DE_VOZ, {
      ...EN_TODOS,
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...partida, audio: enBase64(new Uint8Array(await audio.arrayBuffer())) } satisfies PedidoDeVoz),
      signal: corte,
    });
    const datos = (await respuesta.json()) as Partial<RespuestaDeVoz> & { falla?: FallaDeVoz };
    if (datos.falla) return { falla: datos.falla };
    if (typeof datos.texto !== "string") return { falla: "falla" };
    const { texto, cortado } = recortar(datos.texto);
    return { texto, cortado: cortado || datos.cortado === true };
  } catch {
    return { falla: "falla" };
  }
}

// De a partes, porque no se le pueden pasar miles de letras juntas.
function enBase64(bytes: Uint8Array): string {
  let letras = "";
  for (let i = 0; i < bytes.length; i += 8192) letras += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(letras);
}
