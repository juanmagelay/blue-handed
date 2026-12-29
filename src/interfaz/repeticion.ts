import { carasEn, DESDE_SOFI, REPETICION, RUIDOS } from "../cinematica/planos";
import { contarSegundos, crearProyector, CUADROS, sinMovimiento } from "./proyector";
import { crearSonido } from "./sonido";

export interface Repeticion {
  elemento: HTMLElement | null;
  cortar(): void;
}

// Vuelve a mostrar el accidente desde el lugar de Sofi, y se queda en cómo terminó.
export function repetir(): Repeticion {
  const proyector = crearProyector();
  if (!proyector) return { elemento: null, cortar() {} };
  proyector.pantalla.setAttribute("class", "repeticion");
  const dibujar = (t: number) => proyector.proyectar(carasEn(t, DESDE_SOFI), DESDE_SOFI.camara);

  if (sinMovimiento()) {
    dibujar(REPETICION.quieto);
    return { elemento: proyector.pantalla, cortar() {} };
  }

  const sonido = crearSonido();
  let cortada = false;
  let cuadro = -1;
  dibujar(REPETICION.desde);
  const { desde, hasta } = REPETICION;
  // Lo mismo que se oyó la primera vez. Sin las voces: ya habían terminado.
  sonido.tocar(
    RUIDOS.filter(({ cuando }) => cuando >= desde && cuando < hasta).map(({ cuando, ruido }) => ({ cuando: cuando - desde, ruido })),
  );
  contarSegundos((segundos) => {
    if (cortada) return false;
    const t = Math.min(REPETICION.hasta, REPETICION.desde + segundos);
    const nuevo = Math.floor(t * CUADROS);
    if (nuevo !== cuadro) {
      cuadro = nuevo;
      dibujar(nuevo / CUADROS);
    }
    return t < REPETICION.hasta;
  });
  return {
    elemento: proyector.pantalla,
    cortar() {
      if (cortada) return;
      cortada = true;
      sonido.apagar();
    },
  };
}
