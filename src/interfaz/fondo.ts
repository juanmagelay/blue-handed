import type { Capa, Fundido } from "../sonido/mezclas";
import { alDespertar, losParlantes, sinFrenar, type Parlantes } from "./audio";
import { alLlegar, muestra, type Muestra } from "./muestras";

// Lo que suena sin parar mientras pasa otra cosa. Se pide qué se tiene que oír, y lo demás se va solo.

interface Hecha {
  muestra: Muestra;
  volumen: number;
  // Si no se repite, suena una sola vez.
  vuelve: boolean;
  // Hasta qué tono deja pasar el aire o la pared. Cuanto más tapa, más volumen hace falta para que se oiga igual.
  pared?: number;
}

// Emparejadas como se oyen, ya con su pared: el aula y el recreo iguales, y el pasillo apenas más lejos.
// Van debajo de la música, y la música debajo de las voces.
export const CAPAS: Record<Capa, Hecha> = {
  inicio: { muestra: "inicio", volumen: 0.1, vuelve: true },
  ganaste: { muestra: "ganaste", volumen: 0.11, vuelve: false },
  perdiste: { muestra: "perdiste", volumen: 0.1, vuelve: false },
  aula: { muestra: "aula", volumen: 0.195, vuelve: true, pared: 2800 },
  pasillo: { muestra: "aula", volumen: 0.195, vuelve: true, pared: 520 },
  recreo: { muestra: "recreo", volumen: 0.44, vuelve: true, pared: 560 },
};

interface Sonando {
  fuente: AudioBufferSourceNode;
  volumen: GainNode;
  // De qué volumen a cuál va, y entre qué momentos.
  de: number;
  a: number;
  desde: number;
  hasta: number;
}

const suenan = new Map<Capa, Sonando>();
let pedido: Fundido = { mezcla: {}, tarda: 0 };

export function mezclar(nuevo: Fundido): void {
  pedido = nuevo;
  acomodar();
}

// Si todavía no se puede sonar, o falta armar una muestra, queda pedido.
alDespertar(() => acomodar());
alLlegar(() => acomodar());

function acomodar(): void {
  const parlantes = losParlantes();
  if (!parlantes) return;
  for (const [capa, hecha] of Object.entries(CAPAS) as [Capa, Hecha][]) sinFrenar(() => llevar(capa, hecha, parlantes));
}

function llevar(capa: Capa, hecha: Hecha, { contexto, fondo }: Parlantes): void {
  const ahora = contexto.currentTime;
  const quiere = (pedido.mezcla[capa] ?? 0) * hecha.volumen;
  let suena = suenan.get(capa);
  if (!suena) {
    const lista = quiere ? muestra(hecha.muestra) : null;
    if (!lista) return;
    suena = empezar(capa, hecha, lista, contexto, fondo);
  }
  if (suena.a === quiere) return;
  // Se termina de ir sola. Si la vuelven a pedir, empieza otra.
  if (!quiere) suenan.delete(capa);
  fundir(suena, quiere, ahora, pedido.tarda);
  if (!quiere) suena.fuente.stop(ahora + pedido.tarda + 0.05);
}

function empezar(capa: Capa, { vuelve, pared }: Hecha, lista: AudioBuffer, contexto: AudioContext, fondo: GainNode): Sonando {
  const fuente = new AudioBufferSourceNode(contexto, { buffer: lista, loop: vuelve });
  const volumen = new GainNode(contexto, { gain: 0 });
  (pared ? fuente.connect(new BiquadFilterNode(contexto, { type: "lowpass", frequency: pared })) : fuente).connect(volumen);
  volumen.connect(fondo);
  const ahora = contexto.currentTime;
  const suena: Sonando = { fuente, volumen, de: 0, a: 0, desde: ahora, hasta: ahora };
  // La música va desde el principio. Los chicos ya estaban hablando.
  const esMusica = capa === "inicio" || !vuelve;
  fuente.start(ahora, esMusica ? 0 : Math.random() * lista.duration);
  suenan.set(capa, suena);
  if (!vuelve) {
    fuente.addEventListener("ended", () => {
      if (suenan.get(capa) !== suena) return;
      suenan.delete(capa);
      pedido = { ...pedido, mezcla: {} };
    });
  }
  return suena;
}

// Sigue desde el volumen que tiene en este instante, así un cambio en la mitad de otro no hace un salto.
function fundir(suena: Sonando, a: number, ahora: number, tarda: number): void {
  const { de, desde, hasta, volumen } = suena;
  const va = ahora >= hasta ? suena.a : de + ((suena.a - de) * (ahora - desde)) / (hasta - desde);
  volumen.gain.cancelScheduledValues(ahora);
  volumen.gain.setValueAtTime(va, ahora);
  volumen.gain.linearRampToValueAtTime(a, ahora + tarda);
  Object.assign(suena, { de: va, a, desde: ahora, hasta: ahora + tarda });
}
