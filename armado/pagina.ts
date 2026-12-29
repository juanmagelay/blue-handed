import type { Plugin } from "vite";
import { RUTA_DE_NORMA, RUTA_DE_VOZ } from "../src/red/tipos.ts";

// Lo que hace falta para publicar la página sola, sin el servidor.

// La carpeta donde queda publicada.
export const BASE = "/blue-handed/";

// La dirección del servidor de Norma, si hay. Sin eso, el juego se arma igual con las respuestas sugeridas.
// Tiene que ser solo la dirección: si trae algo más, puede ser otra cosa pegada por error y no se publica.
export function leerServidor(valor: string | undefined): string | null {
  if (!valor?.trim()) return null;
  // El error no muestra lo que había, porque queda escrito en un registro que puede leer cualquiera.
  const mal = new Error("SERVIDOR_DE_NORMA tiene que ser una dirección como https://nombre.cuenta.workers.dev, sin nada después.");
  if (!URL.canParse(valor.trim())) throw mal;
  const direccion = new URL(valor.trim());
  if (direccion.protocol !== "https:" || direccion.href !== `${direccion.origin}/`) throw mal;
  return direccion.origin;
}

// Lo que el navegador le deja hacer a la página. GitHub Pages no deja mandar cabeceras, así que va en una etiqueta.
// Los audios se bajan de la misma dirección. Afuera solo se le puede hablar al servidor, y solo a sus dos rutas.
export const politica = (servidor: string | null): string =>
  [
    "default-src 'none'",
    "script-src 'self'",
    "worker-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    ["connect-src 'self'", ...(servidor ? [RUTA_DE_NORMA, RUTA_DE_VOZ].map((ruta) => servidor + ruta) : [])].join(" "),
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");

const PRIMERA = '<meta charset="utf-8" />';

// Va arriba de todo: lo que está antes de la etiqueta no lo controla.
export function pagina(servidor: string | null): Plugin {
  return {
    name: "pagina",
    transformIndexHtml(html) {
      if (!html.includes(PRIMERA)) throw new Error("No se encontró dónde poner la política de seguridad.");
      const etiquetas = [PRIMERA, `<meta http-equiv="Content-Security-Policy" content="${politica(servidor)}" />`, '<meta name="referrer" content="no-referrer" />'];
      return html.replace(PRIMERA, etiquetas.join("\n    "));
    },
  };
}
