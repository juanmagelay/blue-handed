import { boca, type Tira, type TiraDelPasillo } from "../cinematica/entradas";
import { crear } from "./crear";

// Alguien de cuerpo entero, que se mueve cuadro por cuadro. Si dice algo, la boca va aparte.
// Empieza a moverse a los segundos que se digan. Con nada, ya estaba ahí.
export function crearCapa(tira: Tira | TiraDelPasillo, empieza: number | null): HTMLElement {
  const quien = boca(tira);
  const capa = crear(
    "span",
    { class: empieza === null ? "capa" : "capa llega", "data-tira": tira, "aria-hidden": "true" },
    quien ? crear("span", { class: "boca", "data-de": quien }) : null,
  );
  if (empieza !== null) capa.style.setProperty("--demora", `${empieza}s`);
  return capa;
}
