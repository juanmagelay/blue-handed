import { carasEnClase, EN_CLASE } from "../cinematica/planos";
import { contarSegundos, crearProyector, CUADROS, pantallaParada, sinMovimiento, type VistaDelAula } from "./proyector";

// La seño les habla a todos en el aula. Solo se mueve mientras habla.
export function darClase(): VistaDelAula {
  const proyector = crearProyector();
  if (!proyector) return { elemento: null, hablar() {}, cortar() {} };
  proyector.pantalla.setAttribute("class", "clase");
  const dibujar = (t: number, habla: boolean) =>
    proyector.proyectar(carasEnClase(t, habla), pantallaParada() ? EN_CLASE.parada : EN_CLASE.camara);
  dibujar(0, false);

  let hablando = false;
  // Cada vez que empieza a hablar se cuenta de nuevo, y lo anterior deja de dibujar.
  let vez = 0;
  const callar = () => {
    hablando = false;
    vez += 1;
  };
  return {
    elemento: proyector.pantalla,
    hablar(habla) {
      if (habla === hablando || sinMovimiento()) return;
      callar();
      if (!habla) return dibujar(0, false);
      hablando = true;
      const esta = vez;
      let cuadro = -1;
      contarSegundos((segundos) => {
        if (esta !== vez) return false;
        const nuevo = Math.floor(segundos * CUADROS);
        if (nuevo !== cuadro) {
          cuadro = nuevo;
          dibujar(nuevo / CUADROS, true);
        }
        return true;
      });
    },
    cortar: callar,
  };
}
