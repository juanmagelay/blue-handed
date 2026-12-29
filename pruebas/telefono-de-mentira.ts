// Un teléfono sin micrófono de verdad. Cumple lo que dice la especificación de Audio Session: si el tipo de sonido
// no es "play-and-record" o "auto", corta el micrófono.

type Oyente = (evento: { data: Blob }) => void;

class Pista {
  estado: "viva" | "soltada" | "cortada" = "viva";
  alCortar: (() => void)[] = [];
  stop() {
    if (this.estado === "viva") this.estado = "soltada";
  }
  cortar() {
    if (this.estado !== "viva") return;
    this.estado = "cortada";
    for (const hacer of this.alCortar) hacer();
  }
}

export const telefono = {
  tipo: "auto",
  tipos: [] as string[],
  pistas: [] as Pista[],
  pedidos: [] as unknown[],
  // Qué pasa al pedir permiso.
  permiso: "si" as "si" | "espera" | { falla: string },
  aceptar: () => {},
  formatos: ["audio/webm;codecs=opus"] as string[],
  grabadoras: [] as Grabadora[],
  entrega: true,
  pesa: 20_000,
  // Lo que se grabó, si importa qué dice.
  graba: null as Uint8Array<ArrayBuffer> | null,
};

const DEJA_GRABAR = ["play-and-record", "auto"];

export const navegador = {
  audioSession: {
    get type() {
      return telefono.tipo;
    },
    set type(tipo: string) {
      telefono.tipo = tipo;
      telefono.tipos.push(tipo);
      if (!DEJA_GRABAR.includes(tipo)) for (const pista of telefono.pistas) pista.cortar();
    },
  },
  mediaDevices: {
    async getUserMedia(pedido: unknown) {
      telefono.pedidos.push(pedido);
      if (typeof telefono.permiso === "object") throw Object.assign(new Error("No."), { name: telefono.permiso.falla });
      if (telefono.permiso === "espera") await new Promise<void>((listo) => (telefono.aceptar = listo));
      const pista = new Pista();
      telefono.pistas.push(pista);
      if (!DEJA_GRABAR.includes(telefono.tipo)) pista.cortar();
      return { getTracks: () => [pista], pista };
    },
  },
};

export class Grabadora {
  static isTypeSupported = (tipo: string) => telefono.formatos.includes(tipo);
  state: "inactive" | "recording" = "inactive";
  private oyen: [string, Oyente][] = [];
  constructor(
    readonly flujo: { pista: Pista },
    readonly opciones: { mimeType: string; audioBitsPerSecond: number },
  ) {
    telefono.grabadoras.push(this);
    flujo.pista.alCortar.push(() => this.stop());
  }
  addEventListener = (tipo: string, hacer: Oyente) => void this.oyen.push([tipo, hacer]);
  avisar(tipo: string) {
    const data = new Blob([telefono.graba ?? new Uint8Array(telefono.pesa)]);
    for (const [otro, hacer] of this.oyen) if (otro === tipo) hacer({ data });
  }
  start() {
    if (this.flujo.pista.estado !== "viva") throw Object.assign(new Error("Sin micrófono."), { name: "InvalidStateError" });
    this.state = "recording";
  }
  stop() {
    if (this.state !== "recording") return;
    this.state = "inactive";
    if (!telefono.entrega) return;
    this.avisar("dataavailable");
    this.avisar("stop");
  }
}

export function reiniciar(): void {
  Object.assign(telefono, {
    tipo: "auto",
    tipos: [],
    pistas: [],
    pedidos: [],
    permiso: "si",
    aceptar: () => {},
    formatos: ["audio/webm;codecs=opus"],
    grabadoras: [],
    entrega: true,
    pesa: 20_000,
    graba: null,
  });
}
