import { GOLPE, TURNOS } from "../cinematica/accidente";

// Qué se oye de fondo en cada momento: la música y el murmullo de los demás chicos.

export type Capa =
  // El mismo tema, en tres versiones.
  | "inicio"
  | "ganaste"
  | "perdiste"
  // Chicos hablando: en el aula, desde el pasillo y en el recreo, del otro lado de la puerta.
  | "aula"
  | "pasillo"
  | "recreo";

// Cuánto se oye cada una, de 0 a 1. La que no está, se va.
export type Mezcla = Readonly<Partial<Record<Capa, number>>>;

export interface Fundido {
  mezcla: Mezcla;
  // Cuánto tarda en llegar, en segundos.
  tarda: number;
}

export type Ambiente = "inicio" | "cinematica" | "aula" | "pasillo" | "despacho" | "detenido";

const EMPIEZA_LA_DISCUSION = Math.min(TURNOS.juli[0][0], TURNOS.bruno[0][0]);

// En el aula. Va en orden, con el segundo en que empieza cada cambio.
export const EN_LA_CINEMATICA: readonly (Fundido & { desde: number })[] = [
  // La música acompaña el comienzo y se va antes de que discutan.
  { desde: 0, tarda: 1.2, mezcla: { inicio: 1, aula: 1 } },
  { desde: 2.3, tarda: 2.2, mezcla: { aula: 1 } },
  // Los demás se dan vuelta a mirar.
  { desde: EMPIEZA_LA_DISCUSION, tarda: 0.6, mezcla: { aula: 0.35 } },
  // Se arreglaron: cada uno vuelve a lo suyo.
  { desde: 11.2, tarda: 1.6, mezcla: { aula: 1 } },
  // El golpe del frasco es la pista más importante. Un segundo antes ya no queda nada, y no vuelve.
  { desde: GOLPE - 2, tarda: 1, mezcla: {} },
];

export const FONDOS: Record<Ambiente, Fundido> = {
  inicio: { tarda: 0.4, mezcla: { inicio: 1 } },
  cinematica: EN_LA_CINEMATICA[0]!,
  aula: { tarda: 1.2, mezcla: { aula: 1 } },
  pasillo: { tarda: 1.2, mezcla: { pasillo: 1 } },
  // Para que se oigan el reloj y el vidrio.
  despacho: { tarda: 0.8, mezcla: {} },
  // Un daño real no es parte del juego: no se oye nada.
  detenido: { tarda: 0.03, mezcla: {} },
};

// Desde el timbre hasta que Norma cierra la charla.
export const RECREO: Fundido = { tarda: 2.5, mezcla: { recreo: 1 } };
export const SILENCIO: Fundido = { tarda: 0.8, mezcla: {} };

// La primera nota entra sola, sin fundido que se note.
export const musicaDelResultado = (perdiste: boolean): Fundido => ({
  tarda: 0.03,
  mezcla: perdiste ? { perdiste: 1 } : { ganaste: 1 },
});
