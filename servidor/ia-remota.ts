import type { IA } from "./ia";
import { gastoDeTexto, leerSalida } from "./ia-cloudflare";
import { pedirAlPuente } from "./puente";

// Norma con el modelo de verdad, mientras se desarrolla. NORMA_DE_PRUEBA dice a dónde se manda.
// El navegador espera 30 segundos y puede haber dos intentos.
export const crearIaRemota =
  (direccion: string): IA =>
  async ({ mensajes }, gastar) => {
    const salida = await pedirAlPuente(direccion, { mensajes }, 13_000);
    gastar(gastoDeTexto(salida));
    return leerSalida(salida);
  };
