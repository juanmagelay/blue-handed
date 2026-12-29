// Los parlantes: por acá pasa todo lo que se oye. Los ruidos sueltos van por un lado y lo que suena de fondo por otro.
// Si el navegador no puede, el juego sigue en silencio: todo lo que se oye también se ve o se lee.

export interface Parlantes {
  contexto: AudioContext;
  ruidos: GainNode;
  fondo: GainNode;
}

let parlantes: Parlantes | null = null;
// Junta todo. Se cierra cuando el juego se detiene.
let escenario: GainNode | null = null;
// Lo que maneja el botón del parlante.
let salida: GainNode | null = null;
let callado = false;
let detenido = false;
const esperan: (() => void)[] = [];

// Para hacer algo recién cuando el navegador deje sonar.
export const alDespertar = (hacer: () => void) => void esperan.push(hacer);

export const losParlantes = () => parlantes;
// Si se quiere oír algo. El aparato puede tardar un instante, por ejemplo al volver de otra pestaña.
export const sePuedeOir = () => parlantes !== null && !callado && !detenido;
// Si lo que suene ahora se va a oír.
export const seOye = () => sePuedeOir() && parlantes?.contexto.state === "running";
export const estaDetenido = () => detenido;

// El sonido nunca frena el juego: si algo falla, se sigue sin eso.
export function sinFrenar<T>(hacer: () => T): T | null {
  try {
    return hacer();
  } catch (error) {
    console.warn("Falló un sonido.", error);
    return null;
  }
}

// Cambia un volumen en un instante y no de golpe, que haría un chasquido.
const llevar = ({ gain }: GainNode, volumen: number, contexto: AudioContext) =>
  gain.setTargetAtTime(volumen, contexto.currentTime, 0.01);

// En un iPhone en silencio, lo que suena en una página no se oye salvo que avise que es lo principal, como un video.
// Eso pausa la música de otra app, así que con el parlante apagado se avisa que no hace falta.
// Los navegadores que no lo tienen siguen como siempre.
function avisarAlTelefono(): void {
  try {
    const { audioSession } = navigator as Navigator & { audioSession?: { type: string } };
    if (audioSession) audioSession.type = callado ? "ambient" : "playback";
  } catch {
    // Suena igual, salvo en silencio.
  }
}

// El navegador deja sonar recién después de un toque o una tecla, así que hay que llamarla en cada uno.
export function despertar(): void {
  if (!parlantes) {
    avisarAlTelefono();
    let contexto: AudioContext;
    try {
      contexto = new AudioContext();
    } catch {
      return;
    }
    salida = new GainNode(contexto, { gain: callado ? 0 : 1 });
    salida.connect(contexto.destination);
    escenario = new GainNode(contexto, { gain: detenido ? 0 : 1 });
    escenario.connect(salida);
    const ruidos = new GainNode(contexto, { gain: 1 });
    ruidos.connect(escenario);
    const fondo = new GainNode(contexto, { gain: 1 });
    fondo.connect(escenario);
    parlantes = { contexto, ruidos, fondo };
    for (const hacer of esperan) hacer();
  }
  if (!document.hidden && parlantes.contexto.state !== "running") void parlantes.contexto.resume().catch(() => {});
}

export function callar(si: boolean): void {
  callado = si;
  sinFrenar(() => {
    if (!salida || !parlantes) return;
    avisarAlTelefono();
    llevar(salida, si ? 0 : 1, parlantes.contexto);
  });
}

// Si se cambia de pestaña, todo queda donde estaba.
export function pausar(si: boolean): void {
  if (!parlantes) return;
  void (si ? parlantes.contexto.suspend() : parlantes.contexto.resume()).catch(() => {});
}

// Silencio absoluto. Lo que venía sonando no vuelve cuando se levanta, y mientras tanto no empieza nada.
export function silenciar(si: boolean): void {
  if (detenido === si) return;
  detenido = si;
  sinFrenar(() => {
    if (!parlantes || !escenario) return;
    const { contexto } = parlantes;
    llevar(escenario, si ? 0 : 1, contexto);
    if (!si) return;
    llevar(parlantes.ruidos, 0, contexto);
    parlantes.ruidos = new GainNode(contexto, { gain: 1 });
    parlantes.ruidos.connect(escenario);
  });
}

// Cuando alguien habla, lo de fondo baja. Vuelve de a poco cuando se calla.
const DEBAJO_DE_LA_VOZ = 0.5;
export function hacerLugar(cuando: number, dura = 0.45): void {
  if (!parlantes) return;
  const { gain } = parlantes.fondo;
  gain.cancelScheduledValues(cuando);
  gain.setTargetAtTime(DEBAJO_DE_LA_VOZ, cuando, 0.04);
  gain.setTargetAtTime(1, cuando + dura, 0.25);
}

// Si lo cortaron antes.
export function dejarLugar(): void {
  if (!parlantes) return;
  const { gain } = parlantes.fondo;
  gain.cancelScheduledValues(parlantes.contexto.currentTime);
  gain.setTargetAtTime(1, parlantes.contexto.currentTime, 0.25);
}
