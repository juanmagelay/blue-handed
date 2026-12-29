import { SEGUNDOS_DE_VOZ } from "../red/tipos";
import { crear } from "./crear";

// Muestra que el micrófono oye. Mientras se habla ocupa el lugar del campo: son barras más altas cuanto más fuerte
// se habla, y se llenan de izquierda a derecha, así que también se ve cuánto falta para que corte.

const BARRAS = 40;
// Cada cuánto mira el volumen, en milisegundos.
const CADA = 50;
// Desde qué volumen es una voz, y cuántas veces seguidas hay que oírla para no confundirla con el toque del botón.
const ES_VOZ = 0.35;
const SEGUIDAS = 3;
// Lo que se espera una voz antes de avisar que no se oye.
const SIN_VOZ = 3000;

export interface Onda {
  elemento: HTMLElement;
  // Mira el volumen hasta que la frenen. Avisa cuando oye una voz, o si pasó un rato y todavía no oyó ninguna.
  empezar(volumen: () => number | null, alSaber: (oye: boolean) => void): void;
  // Queda a la vista, quieta.
  frenar(): void;
  quitar(): void;
}

export function crearOnda(): Onda {
  const barras = Array.from({ length: BARRAS }, () => crear("i"));
  const elemento = crear("div", { class: "onda", "aria-hidden": "true" }, ...barras);
  elemento.hidden = true;
  let reloj: ReturnType<typeof setInterval> | undefined;

  const frenar = () => {
    clearInterval(reloj);
    elemento.setAttribute("class", "onda quieta");
  };

  return {
    elemento,
    frenar,
    empezar(volumen, alSaber) {
      frenar();
      elemento.setAttribute("class", "onda");
      for (const barra of barras) {
        barra.setAttribute("class", "");
        barra.style.height = "";
      }
      const empezo = performance.now();
      let ultima = -1;
      let alto = 0;
      let seguidas = 0;
      let oye: boolean | null = null;
      reloj = setInterval(() => {
        const ahora = volumen();
        // Si el navegador no deja medir, no se muestra: una onda chata diría que no oye.
        if (ahora === null) return;
        elemento.hidden = false;
        const pasaron = performance.now() - empezo;
        const cual = Math.min(BARRAS - 1, Math.floor((pasaron / (SEGUNDOS_DE_VOZ * 1000)) * BARRAS));
        if (cual > ultima) alto = 0;
        alto = Math.max(alto, ahora);
        // Si el navegador se atrasó, completa las que se salteó.
        for (let i = Math.min(ultima + 1, cual); i <= cual; i++) {
          barras[i]!.setAttribute("class", "dicha");
          barras[i]!.style.height = `${Math.round(12 + 88 * alto)}%`;
        }
        ultima = cual;

        seguidas = ahora >= ES_VOZ ? seguidas + 1 : 0;
        if (seguidas >= SEGUIDAS && !oye) alSaber((oye = true));
        else if (oye === null && pasaron >= SIN_VOZ) alSaber((oye = false));
      }, CADA);
    },
    quitar() {
      frenar();
      elemento.hidden = true;
    },
  };
}
