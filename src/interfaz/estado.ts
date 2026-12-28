import { base } from "../textos/es/base";

// Pregunta si el servidor está vivo y devuelve el texto para mostrar.
export async function consultarEstado(pedir: typeof fetch = fetch): Promise<string> {
  try {
    const respuesta = await pedir("/api/estado");
    const datos: unknown = await respuesta.json();
    const listo = typeof datos === "object" && datos !== null && "listo" in datos && datos.listo === true;
    return respuesta.ok && listo ? base.conectado : base.sinConexion;
  } catch {
    return base.sinConexion;
  }
}
