import type { Idioma } from "../src/red/tipos";

// Pasa un audio a texto. Recibe el audio en base64 y el idioma en que se juega, y devuelve lo que contestó el modelo, tal como vino.
// Quien la llama lo valida.
export type Oido = (audio: string, idioma: Idioma) => Promise<unknown>;
