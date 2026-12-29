import { camaraEn, carasEn, DURACION, momentoQuieto, planoEn, RUIDOS, type IdPlano } from "../cinematica/planos";
import { EN_LA_CINEMATICA } from "../sonido/mezclas";
import { cinematica as textos } from "../textos";
import { boton, crear } from "./crear";
import type { Escena } from "./escena";
import { mezclar } from "./fondo";
import { contarSegundos, crearProyector, CUADROS, sinMovimiento } from "./proyector";
import { crearSonido } from "./sonido";

// Entra desde negro y se va a negro.
const FUNDIDO = 0.5;

// Muestra lo que pasó en el aula. Devuelve si la vieron entera o la saltearon.
export function verCinematica(escena: Escena): Promise<boolean> {
  const proyector = crearProyector();
  if (!proyector) return Promise.resolve(false);
  const { pantalla, pincel } = proyector;
  const relato = crear("p", { class: "solo-lector", "aria-live": "polite" });
  // Con esta preferencia se ven cuadros quietos, y la imagen no se sacude.
  const quieta = sinMovimiento();
  const sonido = crearSonido();

  return new Promise((listo) => {
    let cuadro = -1;
    let plano: IdPlano | null = null;
    let ruidos = 0;
    let fondos = 0;
    let terminada = false;

    const terminar = (entera: boolean) => {
      if (terminada) return;
      terminada = true;
      window.removeEventListener("keydown", conEscape);
      sonido.apagar();
      listo(entera);
    };
    const conEscape = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") terminar(false);
    };

    const dibujar = (t: number) => {
      const actual = planoEn(t);
      const momento = quieta ? momentoQuieto(t) : t;
      proyector.proyectar(carasEn(momento, actual), quieta ? actual.camara : camaraEn(t, actual));
      const luz = Math.min(1, t / FUNDIDO, (DURACION - t) / FUNDIDO);
      if (luz < 1) {
        pincel.fillStyle = `rgb(0 0 0 / ${1 - Math.max(0, luz)})`;
        pincel.fillRect(0, 0, pantalla.width, pantalla.height);
      }
    };

    const seguir = (segundos: number) => {
      if (segundos >= DURACION) terminar(true);
      if (terminada) return false;
      const actual = planoEn(segundos).id;
      if (actual !== plano) {
        plano = actual;
        relato.textContent = textos.planos[actual];
      }
      for (; RUIDOS[ruidos] && RUIDOS[ruidos]!.cuando <= segundos; ruidos++) sonido.sonar(RUIDOS[ruidos]!.ruido);
      for (; EN_LA_CINEMATICA[fondos] && EN_LA_CINEMATICA[fondos]!.desde <= segundos; fondos++) mezclar(EN_LA_CINEMATICA[fondos]!);
      const nuevo = Math.floor(segundos * CUADROS);
      if (nuevo !== cuadro) {
        cuadro = nuevo;
        dibujar(nuevo / CUADROS);
      }
      return true;
    };

    const saltear = boton(textos.saltear, "principal saltear", () => terminar(false));
    // El Enter con el que empezó el juego puede seguir apretado.
    saltear.addEventListener("keydown", (evento) => {
      if (evento.repeat) evento.preventDefault();
    });
    window.addEventListener("keydown", conEscape);
    escena.ir("cinematica", textos.titulo, { contenido: [crear("div", { class: "cinematica" }, pantalla, relato, saltear)] });
    saltear.focus({ preventScroll: true });
    contarSegundos(seguir);
  });
}
