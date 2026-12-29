import { crear } from "./crear";
import { TOQUES, type Silueta } from "./guion";
import { crearSonido } from "./sonido";

export interface Vidrio {
  elemento: HTMLElement;
  // Bruno cambia de posición a la vista. Si ya estaba así, insiste.
  mostrar(pose: Silueta): void;
}

// La puerta del despacho, con la sombra de Bruno del otro lado.
export function crearVidrio(): Vidrio {
  const elemento = crear("div", { class: "silueta", "aria-hidden": "true" });
  const sonido = crearSonido();
  return {
    elemento,
    mostrar(pose) {
      const gesto = elemento.getAttribute("data-pose") === pose ? "insiste" : "hace";
      elemento.setAttribute("data-pose", pose);
      if (pose === "quieto" || pose === "nadie") {
        elemento.removeAttribute("data-gesto");
        sonido.apagar();
        return;
      }
      elemento.setAttribute("data-gesto", gesto);
      sonido.tocar(TOQUES[gesto].map((cuando) => ({ cuando, ruido: pose === "acusa" ? "vidrio" : "sollozo" })));
    },
  };
}
