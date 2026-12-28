import { GOLPE } from "../cinematica/accidente";
import { carasEn, DESDE_SOFI, REPETICION } from "../cinematica/planos";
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
  let sono = false;
  let cuadro = -1;
  dibujar(REPETICION.desde);
  contarSegundos((segundos) => {
    if (cortada) return false;
    const t = Math.min(REPETICION.hasta, REPETICION.desde + segundos);
    if (!sono && t >= GOLPE) {
      sono = true;
      sonido.sonar("golpe");
    }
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
