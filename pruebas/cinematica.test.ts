import { describe, expect, it } from "vitest";
import { GOLPE, TURNOS } from "../src/cinematica/accidente";
import { crearLienzo } from "../src/cinematica/dibujo";
import { caja, mover, plano, recortar, rectangulo } from "../src/cinematica/formas";
import { camaraEn, carasEn, DESDE_SOFI, DURACION, momentoQuieto, planoEn, PLANOS, REPETICION, RUIDOS } from "../src/cinematica/planos";
import { cinematica } from "../src/textos";

// Cuántos puntos azules se ven en un momento. Lo único de color es la pintura.
function azulEn(t: number, vista: (typeof PLANOS)[number] | typeof DESDE_SOFI = planoEn(t), ancho = 214, alto = 120) {
  const lienzo = crearLienzo(ancho, alto);
  lienzo.dibujar(carasEn(t, vista), "id" in vista ? camaraEn(t, vista) : vista.camara);
  let azules = 0;
  for (let i = 0; i < lienzo.puntos.length; i += 4) if (lienzo.puntos[i + 2]! > lienzo.puntos[i]! + 40) azules += 1;
  return azules;
}
const cada = (desde: number, hasta: number, paso: number) =>
  Array.from({ length: Math.ceil((hasta - desde) / paso) }, (_, i) => desde + i * paso);

describe("la cinemática", () => {
  it("dura entre 25 y 35 segundos, y los planos van en orden", () => {
    expect(DURACION).toBeGreaterThanOrEqual(25);
    expect(DURACION).toBeLessThanOrEqual(35);
    const cortes = PLANOS.map(({ hasta }) => hasta);
    expect(cortes).toEqual(cortes.toSorted((a, b) => a - b));
    expect(PLANOS.map(({ id }) => id)).toEqual(Object.keys(cinematica.planos));
  });

  it("al principio se ve el frasco abierto en la mesa", () => {
    for (const t of [0.5, 2, 4]) expect(azulEn(t)).toBeGreaterThan(20);
  });

  it.each([
    [214, 120],
    [120, 160],
  ])("no se ve quién vuelca el frasco: el golpe queda afuera del cuadro (%i x %i)", (ancho, alto) => {
    const apoya = planoEn(GOLPE);
    const empieza = PLANOS[PLANOS.indexOf(apoya) - 1]!.hasta;
    expect(apoya.id).toBe("apoya");
    for (const t of cada(empieza, apoya.hasta, 0.1)) expect(azulEn(t, apoya, ancho, alto)).toBe(0);
  });

  it("después del golpe, el plano siguiente muestra la pintura derramada", () => {
    expect(azulEn(GOLPE + 1.5)).toBeGreaterThan(200);
  });

  it("los dos discuten la misma cantidad de tiempo", () => {
    const habla = (turnos: readonly (readonly [number, number])[]) =>
      turnos.reduce((total, [desde, hasta]) => total + hasta - desde, 0);
    expect(habla(TURNOS.juli)).toBeCloseTo(habla(TURNOS.bruno), 5);
    const voces = (quien: string) => RUIDOS.filter(({ ruido }) => ruido === quien).length;
    expect(voces("voz_juli")).toBe(voces("voz_bruno"));
  });

  it("desde el lugar de Sofi, el brazo de Bruno tapa el frasco justo antes de que caiga", () => {
    const [antes, golpe] = [azulEn(14, DESDE_SOFI), azulEn(GOLPE - 0.1, DESDE_SOFI)];
    expect(antes).toBeGreaterThan(40);
    expect(golpe).toBeLessThan(antes / 2);
  });

  it("la repetición muestra el frasco antes, el codo y la pintura derramada", () => {
    const { desde, hasta, quieto } = REPETICION;
    expect(desde).toBeLessThan(GOLPE - 1);
    expect(azulEn(desde, DESDE_SOFI)).toBeGreaterThan(40);
    expect(azulEn(quieto, DESDE_SOFI)).toBeLessThan(azulEn(desde, DESDE_SOFI) / 2);
    expect(azulEn(hasta, DESDE_SOFI)).toBeGreaterThan(azulEn(quieto, DESDE_SOFI));
  });

  it("el golpe sacude la imagen, y después queda quieta", () => {
    const plano = planoEn(GOLPE);
    expect(camaraEn(GOLPE - 0.1, plano)).toBe(plano.camara);
    expect(camaraEn(GOLPE + 0.05, plano)).not.toEqual(plano.camara);
    expect(camaraEn(GOLPE + 0.5, plano)).toBe(plano.camara);
  });

  it("con menos movimiento, cada plano muestra momentos suyos", () => {
    for (const t of cada(0, DURACION, 0.25)) {
      const quieto = momentoQuieto(t);
      expect(planoEn(quieto)).toBe(planoEn(t));
    }
    expect(new Set(cada(0, DURACION, 0.25).map(momentoQuieto)).size).toBe(PLANOS.flatMap(({ quietos }) => quietos).length);
  });

  it("el lector de pantalla no cuenta quién fue", () => {
    expect(Object.values(cinematica.planos).join(" ")).not.toMatch(/codo|volc[oó]|tir[oó]/i);
  });
});

describe("el dibujante", () => {
  const camara = { ojo: [0, 0, -3], mira: [0, 0, 0], lente: 40 } as const;
  const colorDelMedio = (caras: Parameters<ReturnType<typeof crearLienzo>["dibujar"]>[0]) => {
    const lienzo = crearLienzo(40, 30);
    lienzo.dibujar(caras, camara);
    return [...lienzo.puntos.slice((15 * 40 + 20) * 4, (15 * 40 + 20) * 4 + 3)];
  };
  const cerca = caja(mover(0, 0, -1), [1, 1, 0.2], [255, 0, 0]);
  const lejos = caja(mover(0, 0, 1), [1, 1, 0.2], [0, 255, 0]);

  it("lo que está cerca tapa a lo de atrás, en cualquier orden", () => {
    const [rojo] = colorDelMedio([...cerca, ...lejos]);
    expect(rojo).toBeGreaterThan(80);
    expect(colorDelMedio([...lejos, ...cerca])).toEqual(colorDelMedio([...cerca, ...lejos]));
  });

  it("no dibuja lo que queda detrás de la cámara, y corta lo que la cruza", () => {
    const vacio = colorDelMedio([]);
    expect(colorDelMedio(caja(mover(0, 0, -6), [1, 1, 1], [255, 0, 0]))).toEqual(vacio);
    const piso = plano(mover(0, -0.2, 0), rectangulo(-5, -9, 5, 9), [0, 0, 255]);
    expect(() => colorDelMedio([piso])).not.toThrow();
  });

  it("un tono muy claro no da la vuelta a negro", () => {
    const blanco = plano(mover(0, 0, 0), rectangulo(-1, -1, 1, 1), [255, 255, 255]);
    const lienzo = crearLienzo(40, 30);
    lienzo.dibujar([blanco], { ojo: [0, 2, 0.01], mira: [0, 0, 0], lente: 40 });
    expect(Math.min(...lienzo.puntos)).toBeGreaterThan(60);
  });

  it("recorta una mancha para que no se salga de la hoja", () => {
    const recortada = recortar([[-2, 0], [0, -2], [2, 0], [0, 2]], -1, -1, 1, 1);
    expect(recortada.length).toBeGreaterThanOrEqual(4);
    for (const [x, z] of recortada) expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(1);
    expect(recortar([[3, 3], [4, 3], [4, 4]], -1, -1, 1, 1)).toEqual([]);
  });
});
