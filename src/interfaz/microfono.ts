import { PESO_DE_VOZ, SEGUNDOS_DE_VOZ } from "../red/tipos";
import { callarParaGrabar, medirVolumen, type Medidor } from "./audio";

// Graba un mensaje. El audio está en la memoria hasta que se manda, y no se guarda en ningún lado.

export type FallaDeGrabacion = "permiso" | "sin_https" | "sin_microfono" | "no_entendio";

export interface Grabacion {
  // Lo grabado, por qué no se pudo, o nada si se canceló.
  audio: Promise<Blob | FallaDeGrabacion | null>;
  terminar(): void;
  cancelar(): void;
  // Qué tan fuerte se oye ahora, de 0 a 1, o nada si no se puede medir.
  volumen(): number | null;
}

// El primero que pueda el navegador. Son los dos que acepta el servidor.
const FORMATOS = ["audio/webm;codecs=opus", "audio/mp4"];
// Alcanza para entender una voz, y pesa poco. Con menos, Safari puede no aceptarlo y grabar con 192.000.
const BITS_POR_SEGUNDO = 32_000;
// Un toque sin querer, en milisegundos.
const MUY_CORTO = 400;
// Si el navegador no entrega lo grabado, no se lo espera más.
const ENTREGA = 2000;

const formato = () => (typeof MediaRecorder === "undefined" ? undefined : FORMATOS.find((tipo) => MediaRecorder.isTypeSupported(tipo)));

// Fuera de una dirección https, los navegadores esconden el micrófono: ni siquiera preguntan si se puede usar.
const hayMicrofono = (): boolean => Boolean(navigator.mediaDevices?.getUserMedia);
export const sePuedeGrabar = (): boolean => hayMicrofono() && formato() !== undefined;

// Pide el micrófono y avisa cuando ya está escuchando. Pase lo que pase, al final lo suelta y vuelve el sonido.
export function grabar(alEscuchar: () => void): Grabacion {
  let flujo: MediaStream | null = null;
  let grabadora: MediaRecorder | null = null;
  let medidor: Medidor | null = null;
  let empezo = 0;
  let espera: ReturnType<typeof setTimeout> | undefined;
  let abierta = true;
  let entregar: (resultado: Blob | FallaDeGrabacion | null) => void = () => {};
  const audio = new Promise<Blob | FallaDeGrabacion | null>((listo) => (entregar = listo));

  // Es la única salida. El orden importa: si el sonido vuelve antes de soltar el micrófono, el iPhone lo corta.
  const cerrar = (resultado: Blob | FallaDeGrabacion | null) => {
    if (!abierta) return;
    abierta = false;
    clearTimeout(espera);
    document.removeEventListener("visibilitychange", alTapar);
    medidor?.dejar();
    soltar(flujo);
    callarParaGrabar(false);
    entregar(resultado);
  };
  const cancelar = () => cerrar(null);
  const alTapar = () => {
    if (document.hidden) cancelar();
  };
  const terminar = () => {
    // Todavía no había empezado.
    if (grabadora?.state !== "recording") return cancelar();
    clearTimeout(espera);
    espera = setTimeout(() => cerrar("no_entendio"), ENTREGA);
    grabadora.stop();
  };

  const empezar = async () => {
    // Solo pasa mientras se desarrolla: en el juego publicado, sin https no aparece el botón.
    if (!hayMicrofono()) return cerrar("sin_https");
    const tipo = formato();
    if (!tipo) return cerrar("sin_microfono");
    // Recién acá el navegador pregunta, y solo si todavía no le dijeron que sí.
    const pedido = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    // Cancelaron mientras se pedía el permiso.
    if (!abierta) return soltar(pedido);
    flujo = pedido;
    const partes: Blob[] = [];
    grabadora = new MediaRecorder(flujo, { mimeType: tipo, audioBitsPerSecond: BITS_POR_SEGUNDO });
    grabadora.addEventListener("dataavailable", ({ data }) => partes.push(data));
    grabadora.addEventListener("error", () => cerrar("sin_microfono"));
    // También termina sola si desconectan el micrófono.
    grabadora.addEventListener("stop", () => {
      const grabado = new Blob(partes, { type: tipo });
      const sirve = performance.now() - empezo >= MUY_CORTO && grabado.size > 0 && grabado.size <= PESO_DE_VOZ;
      cerrar(sirve ? grabado : "no_entendio");
    });
    grabadora.start();
    empezo = performance.now();
    medidor = medirVolumen(flujo);
    espera = setTimeout(terminar, SEGUNDOS_DE_VOZ * 1000);
    alEscuchar();
  };

  document.addEventListener("visibilitychange", alTapar);
  callarParaGrabar(true);
  empezar().catch((error: unknown) => cerrar(porQue(error)));
  return { audio, terminar, cancelar, volumen: () => (abierta && medidor ? medidor.volumen() : null) };
}

// Apaga la luz del micrófono.
const soltar = (flujo: MediaStream | null) => {
  for (const pista of flujo?.getTracks() ?? []) pista.stop();
};

const porQue = (error: unknown): FallaDeGrabacion =>
  error instanceof Error && /^(?:NotAllowed|Security)Error$/.test(error.name) ? "permiso" : "sin_microfono";
