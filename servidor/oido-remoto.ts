import type { Oido } from "./oido";
import { pedirAlPuente } from "./puente";

// La voz con el modelo de verdad, mientras se desarrolla. OIDO_DE_PRUEBA dice a dónde se manda.
export const crearOidoRemoto =
  (direccion: string): Oido =>
  (audio, idioma) =>
    pedirAlPuente(direccion, { audio, idioma }, 15_000);
