import { describe, expect, it } from "vitest";
import { GOLPE, TURNOS } from "../src/cinematica/accidente";
import { CARAS, gestoDeCara, type Animo } from "../src/cinematica/cabezas";
import datos from "../src/cinematica/cabezas.json";
import { crearLienzo, type Camara } from "../src/cinematica/dibujo";
import { caja, mover, plano, recortar, rectangulo } from "../src/cinematica/formas";
import { camaraEn, carasEn, carasEnClase, DESDE_SOFI, DURACION, EN_CLASE, momentoQuieto, planoEn, PLANOS, REPETICION, RUIDOS } from "../src/cinematica/planos";
import { cinematica } from "../src/textos";

// Cuántos puntos azules se ven en un momento. Lo único azul es la pintura.
function azulEn(t: number, vista: (typeof PLANOS)[number] | { desde: "sofi"; camara: Camara } = planoEn(t), ancho = 214, alto = 120) {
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

  it("los ruidos van en orden, terminan antes que la escena y el golpe suena una sola vez", () => {
    const momentos = RUIDOS.map(({ cuando }) => cuando);
    expect(momentos).toEqual(momentos.toSorted((a, b) => a - b));
    expect(momentos.at(-1)).toBeLessThan(DURACION);
    expect(RUIDOS.filter(({ ruido }) => ruido === "golpe")).toEqual([{ cuando: GOLPE, ruido: "golpe" }]);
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

  it("en un celular parado, el frasco y el codo quedan arriba de la caja de texto", () => {
    const [ancho, alto] = [240, 320];
    const vista = { ...DESDE_SOFI, camara: DESDE_SOFI.parada };
    const lienzo = crearLienzo(ancho, alto);
    // La caja empieza cerca de los dos tercios de la pantalla, y a los costados se recorta un poco.
    for (const t of [REPETICION.desde, GOLPE - 0.5, REPETICION.hasta]) {
      lienzo.dibujar(carasEn(t, vista), vista.camara);
      const azules = Array.from({ length: ancho * alto }, (_, i) => i).filter((i) => lienzo.puntos[i * 4 + 2]! > lienzo.puntos[i * 4]! + 40);
      expect(azules.length).toBeGreaterThan(40);
      for (const i of azules) {
        expect(Math.floor(i / ancho) / alto).toBeLessThan(0.62);
        expect(Math.abs((i % ancho) / ancho - 0.5)).toBeLessThan(0.36);
      }
    }
    // Más cerca que en una pantalla ancha: el frasco se ve al menos el doble de grande.
    expect(azulEn(REPETICION.desde, vista, ancho, alto)).toBeGreaterThan(2 * azulEn(REPETICION.desde, DESDE_SOFI, ancho, alto));
  });

  it("en la clase no hay pintura, y la seño mueve la boca solo si habla", () => {
    const dibujo = (t: number, habla: boolean) => {
      const lienzo = crearLienzo(214, 120);
      lienzo.dibujar(carasEnClase(t, habla), EN_CLASE.camara);
      return lienzo.puntos.slice();
    };
    const callada = dibujo(0, false);
    expect(callada.some((_, i) => i % 4 === 0 && callada[i + 2]! > callada[i]! + 40)).toBe(false);
    expect(dibujo(1, false)).toEqual(callada);
    expect(dibujo(0.1, true)).not.toEqual(dibujo(0.4, true));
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

describe("las cabezas", () => {
  const animos: Animo[] = [-1, 0, 0.6, 1].flatMap((cejas) => [0, 0.3, 0.6, 1].flatMap((boca) => [-1, 0, 1].map((sonrisa) => ({ cejas, boca, sonrisa }))));

  it("cada ánimo tiene su cara", () => {
    expect(gestoDeCara({})).toBe("sereno");
    expect(gestoDeCara({ sonrisa: 1 })).toBe("sonrie");
    expect(gestoDeCara({ boca: 0.8 })).toBe("habla");
    expect(gestoDeCara({ cejas: 1, sonrisa: -1 })).toBe("enojo");
    expect(gestoDeCara({ cejas: 1, boca: 0.9 })).toBe("enojo_grita");
    expect(gestoDeCara({ cejas: -0.8, boca: 0.6 })).toBe("susto");
    expect(gestoDeCara({ cejas: -1, boca: 0.9, llanto: 1 })).toBe("llora_grita");
  });

  it("Bruno y Juli tienen dibujadas todas las caras que pueden poner", () => {
    for (const animo of animos) {
      expect(datos.cabezas.juli.gestos).toContain(gestoDeCara(animo));
      expect(datos.cabezas.bruno.gestos).toContain(gestoDeCara(animo));
      expect(datos.cabezas.bruno.gestos).toContain(gestoDeCara({ ...animo, llanto: 1 }));
    }
  });

  it("no tienen nada del azul de la pintura", () => {
    let azules = 0;
    for (let i = 0; i < CARAS.puntos.length; i += 3) if (CARAS.puntos[i + 2]! > CARAS.puntos[i]! + 40) azules += 1;
    expect(azules).toBe(0);
  });

  it("los triángulos caen adentro de la imagen", () => {
    for (const { puntos, uv, cara, oreja, pelo, gestos } of Object.values(datos.cabezas)) {
      expect(puntos.length / 3).toBe(uv.length / 2);
      expect(Math.max(...cara, ...oreja, ...pelo)).toBeLessThan(puntos.length / 3);
      expect(gestos.length * 64).toBeLessThanOrEqual(CARAS.ancho);
      expect(Math.max(...uv.filter((_, i) => i % 2))).toBeLessThanOrEqual(CARAS.alto);
    }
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
