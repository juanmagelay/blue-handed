import type { FallaDeVoz } from "../src/red/tipos";
import { diaDe, type Apartado, type Motivo, type Que } from "./reparto";

// Lo que cada pedido le pregunta al contador antes de usar la IA, y lo que le cuenta después.

export interface Contador {
  apartar(quien: string, que: Que): Promise<Apartado | Motivo>;
  corregir(quien: string, que: Que, cuando: Apartado, gasto: number | null): Promise<void>;
}

const AVISO: Record<Motivo, FallaDeVoz> = { conexion: "sin_ia", hora: "pausa", voz: "voz_agotada", a_la_vez: "limite" };

// Si hay lugar, usa la IA y anota lo que gastó. Si no, dice por qué.
export async function conCupo<T>(
  contador: Contador,
  quien: string,
  que: Que,
  usar: (gastar: (neurons: number | null) => void) => Promise<T>,
): Promise<T | FallaDeVoz> {
  // Si no se puede contar, no se gasta.
  const apartado = await contador.apartar(quien, que).catch(() => null);
  if (!apartado) return "sin_ia";
  if (typeof apartado === "string") return AVISO[apartado];
  let gasto: number | null = null;
  try {
    return await usar((neurons) => {
      if (neurons !== null) gasto = (gasto ?? 0) + neurons;
    });
  } finally {
    await contador.corregir(quien, que, apartado, gasto).catch(() => {});
  }
}

// Lo que gastó una llamada a Workers AI, si lo dice.
export function gastoDe(salida: unknown): number | null {
  const { usage } = (salida ?? {}) as { usage?: { neurons?: unknown } };
  const neurons = usage?.neurons;
  return typeof neurons === "number" && Number.isFinite(neurons) && neurons >= 0 ? neurons : null;
}

// Un código para contar los pedidos de una conexión sin saber cuál es. Cambia todos los días.
export async function codigoDe(clave: string, conexion: string, ahora = Date.now()): Promise<string> {
  const letras = new TextEncoder();
  const llave = await crypto.subtle.importKey("raw", letras.encode(clave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const firma = await crypto.subtle.sign("HMAC", llave, letras.encode(`cupo ${diaDe(ahora)} ${red(conexion)}`));
  return btoa(String.fromCharCode(...new Uint8Array(firma).subarray(0, 12)));
}

// En las direcciones nuevas, una sola casa tiene millones: cuenta la primera mitad, que es la de la casa.
export function red(conexion: string): string {
  if (!conexion.includes(":")) return conexion;
  const [antes = "", despues] = conexion.toLowerCase().split("%")[0]!.split("::");
  const partes = (texto: string) => (texto ? texto.split(":") : []);
  const fin = partes(despues ?? "");
  const falta = despues === undefined ? 0 : Math.max(0, 8 - partes(antes).length - fin.length);
  const completa = [...partes(antes), ...Array<string>(falta).fill("0"), ...fin];
  return completa.slice(0, 4).map((parte) => parte.replace(/^0+(?=.)/, "")).join(":");
}
