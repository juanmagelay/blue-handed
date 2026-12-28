import "./interfaz/estilos.css";
import "./interfaz/ambiente.css";
import { iniciar } from "./interfaz/juego";

const raiz = document.querySelector<HTMLElement>("#juego");
if (raiz) void iniciar(raiz);
