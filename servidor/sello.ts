// Firma lo que el servidor le devuelve al navegador, para reconocerlo cuando vuelve.
// Así no hace falta guardar ninguna conversación.

const texto = new TextEncoder();
const importar = (clave: string) =>
  crypto.subtle.importKey("raw", texto.encode(clave), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);

const aBase64 = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const deBase64 = (base64: string) =>
  Uint8Array.from(atob(base64.replaceAll("-", "+").replaceAll("_", "/")), (letra) => letra.charCodeAt(0));

// El contexto es lo que pasó antes: un sello no sirve en otra partida ni en otro orden.
const unir = (contexto: string, datos: string) => texto.encode(`${contexto}\n${datos}`);

export async function sellar(clave: string, contexto: string, datos: unknown): Promise<string> {
  const cuerpo = aBase64(texto.encode(JSON.stringify(datos)));
  const firma = await crypto.subtle.sign("HMAC", await importar(clave), unir(contexto, cuerpo));
  return `${cuerpo}.${aBase64(new Uint8Array(firma))}`;
}

// Devuelve los datos solo si los firmó este servidor.
export async function abrirSello(clave: string, contexto: string, sello: string): Promise<unknown> {
  const [cuerpo, firma, ...resto] = sello.split(".");
  if (!cuerpo || !firma || resto.length) return null;
  try {
    const valido = await crypto.subtle.verify("HMAC", await importar(clave), deBase64(firma), unir(contexto, cuerpo));
    return valido ? JSON.parse(new TextDecoder().decode(deBase64(cuerpo))) : null;
  } catch {
    return null;
  }
}
