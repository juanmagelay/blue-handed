// Los archivos del juego los sirve Cloudflare. Acá llega solo lo que no es un archivo.
export function responder(pedido: Request): Response {
  const { pathname } = new URL(pedido.url);

  if (pathname === "/api/estado") {
    if (pedido.method !== "GET") return json({ error: "metodo" }, 405);
    return json({ listo: true });
  }

  return json({ error: "no_encontrado" }, 404);
}

function json(datos: unknown, status = 200): Response {
  return Response.json(datos, { status, headers: { "cache-control": "no-store" } });
}
