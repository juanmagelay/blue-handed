import "./interfaz/estilos.css";
import "./interfaz/ambiente.css";
import { estaAdentroDeOtra, mandarAfuera } from "./interfaz/afuera";
import { iniciar } from "./interfaz/juego";

const raiz = document.querySelector<HTMLElement>("#juego");
if (raiz) {
  if (estaAdentroDeOtra()) mandarAfuera(raiz);
  else void iniciar(raiz);
}
