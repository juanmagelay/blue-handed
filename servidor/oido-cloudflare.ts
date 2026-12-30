import type { Idioma } from "../src/red/tipos";
import { ESCUCHA } from "../src/textos/todos";
import { usar, type Modelos } from "./ia-cloudflare";
import type { Oido } from "./oido";

// Cómo se le pide a Whisper, en Cloudflare Workers AI, que pase una voz a texto.
// Cloudflare no conserva el audio después de contestar ni entrena con él. Lo dice acá:
// developers.cloudflare.com/workers-ai/platform/data-usage

export const MODELO_DE_VOZ = "@cf/openai/whisper-large-v3-turbo";

export const armarEntradaDeVoz = (audio: string, idioma: Idioma) => ({
  audio,
  task: "transcribe",
  language: ESCUCHA[idioma].idioma,
  // Saltea los silencios, que es donde inventa.
  vad_filter: true,
  condition_on_previous_text: false,
  initial_prompt: ESCUCHA[idioma].pista,
});

// La voz de la versión publicada. Acá no se corta por tiempo: un audio armado para durar horas se tiene que contar entero.
// Quien juega no espera más de 20 segundos, porque corta el navegador.
export const crearOido =
  (modelos: Modelos): Oido =>
  (audio, idioma) =>
    usar(modelos, MODELO_DE_VOZ, armarEntradaDeVoz(audio, idioma));
