import "./interfaz/estilos.css";
import { consultarEstado } from "./interfaz/estado";
import { base } from "./textos/es/base";

const estado = document.querySelector<HTMLElement>("#estado");

if (estado) {
  estado.textContent = base.consultando;
  estado.textContent = await consultarEstado();
}
