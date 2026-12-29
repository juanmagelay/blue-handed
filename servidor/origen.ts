// Quién puede pedirle algo al servidor. Un navegador siempre dice desde qué página sale el pedido, y la página no lo puede cambiar.
// Quien arma pedidos a mano sí puede mentir: a ese lo frenan los límites por conexión y el contador del día.

// Donde está publicado el juego. Es la única, entera y sin comodines.
export const ORIGEN = "https://juanmagelay.github.io";

export const esDeLaPagina = (pedido: Request): boolean => pedido.headers.get("origin") === ORIGEN;

// Mientras se desarrolla, la página y el servidor están en la misma dirección. No llega a la versión publicada.
export function esDeAcaMismo(pedido: Request): boolean {
  const origen = pedido.headers.get("origin");
  const sitio = pedido.headers.get("sec-fetch-site");
  return (origen === null || origen === new URL(pedido.url).origin) && (sitio === null || sitio === "same-origin");
}
