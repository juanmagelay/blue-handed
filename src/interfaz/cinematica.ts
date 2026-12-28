import { crearLienzo, type Lienzo } from "../cinematica/dibujo";
import { camaraEn, carasEn, DURACION, momentoQuieto, planoEn, RUIDOS, type IdPlano } from "../cinematica/planos";
import { cinematica as textos } from "../textos";
import { boton, crear } from "./crear";
import type { Escena } from "./escena";
import { crearSonido } from "./sonido";

// Pocos cuadros por segundo, como en los juegos de los noventa.
const CUADROS = 15;
const LADO_CORTO = 240;
// Entra desde negro y se va a negro.
const FUNDIDO = 0.5;

// Tan ancha o tan alta como la pantalla, sin pasarse.
function medidas(): [ancho: number, alto: number] {
  const proporcion = Math.min(16 / 9, Math.max(3 / 4, window.innerWidth / window.innerHeight));
  return proporcion >= 1
    ? [Math.round(LADO_CORTO * proporcion), LADO_CORTO]
    : [LADO_CORTO, Math.round(LADO_CORTO / proporcion)];
}

// Muestra lo que pasó en el aula. Devuelve si la vieron entera o la saltearon.
export function verCinematica(escena: Escena): Promise<boolean> {
  const pantalla = crear("canvas", { "aria-hidden": "true" });
  const pincel = pantalla.getContext("2d");
  if (!pincel) return Promise.resolve(false);
  const relato = crear("p", { class: "solo-lector", "aria-live": "polite" });
  // Con esta preferencia se ven cuadros quietos, y la imagen no se sacude.
  const quieta = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sonido = crearSonido();

  return new Promise((listo) => {
    let lienzo: Lienzo | null = null;
    let segundos = 0;
    let antes: number | null = null;
    let cuadro = -1;
    let plano: IdPlano | null = null;
    let ruidos = 0;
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
      const [ancho, alto] = medidas();
      if (lienzo?.ancho !== ancho || lienzo.alto !== alto) {
        lienzo = crearLienzo(ancho, alto);
        pantalla.width = ancho;
        pantalla.height = alto;
      }
      const actual = planoEn(t);
      const momento = quieta ? momentoQuieto(t) : t;
      lienzo.dibujar(carasEn(momento, actual), quieta ? actual.camara : camaraEn(t, actual));
      pincel.putImageData(new ImageData(lienzo.puntos, ancho, alto), 0, 0);
      const luz = Math.min(1, t / FUNDIDO, (DURACION - t) / FUNDIDO);
      if (luz < 1) {
        pincel.fillStyle = `rgb(0 0 0 / ${1 - Math.max(0, luz)})`;
        pincel.fillRect(0, 0, ancho, alto);
      }
    };

    const seguir = (ahora: number) => {
      if (terminada) return;
      // Si la pestaña estuvo tapada, sigue desde donde estaba.
      segundos += Math.min(0.1, (ahora - (antes ?? ahora)) / 1000);
      antes = ahora;
      if (segundos >= DURACION) return terminar(true);
      const actual = planoEn(segundos).id;
      if (actual !== plano) {
        plano = actual;
        relato.textContent = textos.planos[actual];
      }
      for (; RUIDOS[ruidos] && RUIDOS[ruidos]!.cuando <= segundos; ruidos++) sonido.sonar(RUIDOS[ruidos]!.ruido);
      const nuevo = Math.floor(segundos * CUADROS);
      if (nuevo !== cuadro) {
        cuadro = nuevo;
        dibujar(nuevo / CUADROS);
      }
      requestAnimationFrame(seguir);
    };

    const saltear = boton(textos.saltear, "principal saltear", () => terminar(false));
    // El Enter con el que empezó el juego puede seguir apretado.
    saltear.addEventListener("keydown", (evento) => {
      if (evento.repeat) evento.preventDefault();
    });
    window.addEventListener("keydown", conEscape);
    escena.ir("cinematica", textos.titulo, { contenido: [crear("div", { class: "cinematica" }, pantalla, relato, saltear)] });
    saltear.focus({ preventScroll: true });
    requestAnimationFrame(seguir);
  });
}
