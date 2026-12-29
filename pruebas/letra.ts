import { readFileSync } from "node:fs";

// Cuánto ocupa un texto con la letra del juego, sin navegador. Lee el ancho de cada letra del archivo.
const b = readFileSync(new URL("../src/interfaz/fuentes/PixelOperator.ttf", import.meta.url));
const tabla = (nombre: string): number => {
  for (let i = 0; i < b.readUInt16BE(4); i++) {
    const o = 12 + i * 16;
    if (b.toString("latin1", o, o + 4) === nombre) return b.readUInt32BE(o + 8);
  }
  throw new Error(`Falta ${nombre}.`);
};
const porEm = b.readUInt16BE(tabla("head") + 18);
const ultimo = b.readUInt16BE(tabla("hhea") + 34) - 1;

function dibujoDe(letra: number): number {
  const cmap = tabla("cmap");
  for (let i = 0; i < b.readUInt16BE(cmap + 2); i++) {
    const s = cmap + b.readUInt32BE(cmap + 8 + i * 8);
    if (b.readUInt16BE(s) !== 4) continue;
    const tramos = b.readUInt16BE(s + 6);
    for (let j = 0; j < tramos; j += 2) {
      if (letra > b.readUInt16BE(s + 14 + j)) continue;
      const desde = b.readUInt16BE(s + 16 + tramos + j);
      if (letra < desde) break;
      const suma = b.readInt16BE(s + 16 + tramos * 2 + j);
      const lugar = s + 16 + tramos * 3 + j;
      const salto = b.readUInt16BE(lugar);
      return ((salto ? b.readUInt16BE(lugar + salto + (letra - desde) * 2) : letra) + suma) & 65535;
    }
  }
  return 0;
}

export function anchoDe(texto: string, puntos: number): number {
  let suma = 0;
  for (const letra of texto) {
    const dibujo = dibujoDe(letra.codePointAt(0)!);
    if (!dibujo) throw new Error(`La letra del juego no tiene ${letra}`);
    suma += b.readUInt16BE(tabla("hmtx") + Math.min(dibujo, ultimo) * 4);
  }
  return (suma * puntos) / porEm;
}

export function renglonesDe(texto: string, puntos: number, ancho: number): number {
  let usados = 1;
  let renglon = "";
  for (const palabra of texto.split(" ")) {
    const junto = renglon ? `${renglon} ${palabra}` : palabra;
    if (anchoDe(junto, puntos) <= ancho) renglon = junto;
    else {
      usados++;
      renglon = palabra;
    }
  }
  return usados;
}
