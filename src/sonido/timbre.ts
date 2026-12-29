import { azarDe, Banda, conEco, crearPista, entre, HZ, poner, sinGraves, suave, sumarModo, type Pista } from "./sintesis";

// El timbre del recreo: un martillito eléctrico que golpea una campana de chapa unas veinte veces por segundo.
// Cuando cortan la corriente, la campana queda vibrando sola.

const CORRIENTE = 1.95;
const POR_SEGUNDO = 20;

// Los tonos de una campana chata no son múltiplos entre sí: por eso suena a metal y no a nota.
// Cada uno va de a dos, casi iguales, y ese roce es el temblor del metal.
const TONOS = [
  { hz: 2204, volumen: 0.16, tau: 0.38, roce: 4 },
  { hz: 905, volumen: 0.3, tau: 0.4, roce: 3 },
  { hz: 2210, volumen: 1, tau: 0.045, roce: 7 },
  { hz: 3870, volumen: 0.85, tau: 0.03, roce: 11 },
  { hz: 5920, volumen: 0.6, tau: 0.02, roce: 16 },
  { hz: 8150, volumen: 0.35, tau: 0.013, roce: 21 },
];

export function timbre(): Pista {
  const azar = azarDe(7);
  const pista = crearPista(2.9, false);
  const onda = new Float32Array(Math.ceil(2.9 * HZ));
  const chasquido = new Banda();
  chasquido.poner(3600, 2600);

  let t = 0;
  let golpe = 0;
  while (t < CORRIENTE) {
    const desde = Math.round(t * HZ);
    // Los primeros golpes son más flojos, hasta que el martillo toma envión.
    const fuerza = Math.min(1, 0.55 + golpe * 0.15) * entre(azar, 0.86, 1.1);
    for (const { hz, volumen, tau, roce } of TONOS) {
      // Nunca pega dos veces en el mismo lugar.
      const donde = entre(azar, 0.75, 1.2);
      sumarModo(onda, desde, hz, volumen * fuerza * donde, tau);
      sumarModo(onda, desde, hz + roce, volumen * fuerza * 0.6 * donde, tau * 0.9);
    }
    for (let i = 0; i < HZ * 0.006; i++) {
      if (desde + i < onda.length) onda[desde + i]! += chasquido.pasar(azar() * 2 - 1) * 1.6 * fuerza * (1 - i / (HZ * 0.006));
    }
    t += (1 / POR_SEGUNDO) * entre(azar, 0.95, 1.05);
    golpe++;
  }
  // El zumbido del electroimán, solo mientras hay corriente.
  for (let i = 0; i < onda.length; i++) {
    const s = i / HZ;
    const prendido = suave(s / 0.02) * suave((CORRIENTE - s) / 0.03);
    if (prendido) onda[i]! += (Math.sin(2 * Math.PI * 100 * s) + 0.6 * Math.sin(2 * Math.PI * 200 * s) + 0.4 * Math.sin(2 * Math.PI * 300 * s)) * 0.07 * prendido;
  }
  poner(pista, onda, 0, 0.3);
  // Suena en el pasillo.
  conEco(pista, 0.22, 0.7, 0.35);
  sinGraves(pista, 70);
  const total = pista.izquierda.length;
  for (let i = 0; i < total; i++) {
    const k = suave((total - 1 - i) / (0.5 * HZ));
    pista.izquierda[i] = pista.izquierda[i]! * k;
    pista.derecha[i] = pista.derecha[i]! * k;
  }
  return pista;
}
