import "./interfaz/estilos.css";
import "./interfaz/ambiente.css";
import { estaAdentroDeOtra, mandarAfuera } from "./interfaz/afuera";
import { iniciar } from "./interfaz/juego";
import { usarVoces } from "./interfaz/voces";
import { hablarEn } from "./textos";
import type { Textos } from "./textos/tipos";
import type { Voces } from "./voz/habla";

// El juego es el mismo en los dos idiomas. Cada página le pasa sus textos y sus voces, y no baja los del otro.
export function arrancar(textos: Textos, voces: Voces): void {
  hablarEn(textos);
  usarVoces(voces);
  const raiz = document.querySelector<HTMLElement>("#juego");
  if (!raiz) return;
  if (estaAdentroDeOtra()) mandarAfuera(raiz);
  else void iniciar(raiz);
}
