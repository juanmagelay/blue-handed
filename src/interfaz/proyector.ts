import { crearLienzo, type Camara, type Lienzo } from "../cinematica/dibujo";
import type { Cara } from "../cinematica/formas";
import { crear } from "./crear";

// Pocos cuadros por segundo, como en los juegos de los noventa.
export const CUADROS = 15;
const LADO_CORTO = 240;

export const sinMovimiento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface Proyector {
  pantalla: HTMLCanvasElement;
  pincel: CanvasRenderingContext2D;
  proyectar(caras: Cara[], camara: Camara): void;
}

// Algo del aula que se ve en lugar del despacho. Si no se puede dibujar, no hay elemento.
export interface VistaDelAula {
  elemento: HTMLElement | null;
  // Si la seño está hablando.
  hablar(habla: boolean): void;
  cortar(): void;
}

export const pantallaParada = () => window.innerHeight > window.innerWidth;

// Donde se ve lo que pasó en el aula. Si el navegador no puede dibujar, nada.
export function crearProyector(): Proyector | null {
  const pantalla = crear("canvas", { "aria-hidden": "true" });
  const pincel = pantalla.getContext("2d");
  if (!pincel) return null;
  let lienzo: Lienzo | null = null;
  return {
    pantalla,
    pincel,
    proyectar(caras, camara) {
      const [ancho, alto] = medidas();
      if (lienzo?.ancho !== ancho || lienzo.alto !== alto) {
        lienzo = crearLienzo(ancho, alto);
        pantalla.width = ancho;
        pantalla.height = alto;
      }
      lienzo.dibujar(caras, camara);
      pincel.putImageData(new ImageData(lienzo.puntos, ancho, alto), 0, 0);
    },
  };
}

// Tan ancha o tan alta como la pantalla, sin pasarse.
function medidas(): [ancho: number, alto: number] {
  const proporcion = Math.min(16 / 9, Math.max(3 / 4, window.innerWidth / window.innerHeight));
  return proporcion >= 1
    ? [Math.round(LADO_CORTO * proporcion), LADO_CORTO]
    : [LADO_CORTO, Math.round(LADO_CORTO / proporcion)];
}

// Avisa cuántos segundos pasaron hasta que le digan que no siga.
// Si la pestaña estuvo tapada, sigue desde donde estaba.
export function contarSegundos(avisar: (segundos: number) => boolean): void {
  let segundos = 0;
  let antes: number | null = null;
  const seguir = (ahora: number) => {
    segundos += Math.min(0.1, (ahora - (antes ?? ahora)) / 1000);
    antes = ahora;
    if (avisar(segundos)) requestAnimationFrame(seguir);
  };
  requestAnimationFrame(seguir);
}
