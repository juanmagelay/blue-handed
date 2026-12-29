// Pasa un audio a texto. Recibe el audio en base64 y devuelve lo que contestó el modelo, tal como vino.
// Quien la llama lo valida.
export type Oido = (audio: string) => Promise<unknown>;
