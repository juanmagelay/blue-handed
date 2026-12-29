import { crear } from "./crear";
import { TOQUES, type Silueta } from "./guion";
import { crearSonido, type Sonido } from "./sonido";

export interface Vidrio {
  elemento: HTMLElement;
  // Bruno cambia de posición a la vista. Si ya estaba así, insiste.
  mostrar(pose: Silueta): void;
}

// La puerta del despacho, con la sombra de Bruno del otro lado.
export function crearVidrio(): Vidrio {
  const elemento = crear("div", { class: "silueta", "aria-hidden": "true" });
  let sonido: Sonido | null = null;
  return {
    elemento,
    mostrar(pose) {
      const gesto = elemento.getAttribute("data-pose") === pose ? "insiste" : "hace";
      elemento.setAttribute("data-pose", pose);
      if (pose === "quieto" || pose === "nadie") {
        elemento.removeAttribute("data-gesto");
        sonido?.apagar();
        sonido = null;
        return;
      }
      elemento.setAttribute("data-gesto", gesto);
      sonido ??= crearSonido();
      for (const segundos of TOQUES[gesto]) sonido.sonar(pose === "acusa" ? "vidrio" : "sollozo", segundos);
    },
  };
}
