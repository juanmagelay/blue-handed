// Reparte el cupo gratis del día, para que nadie lo gaste solo. Cuenta en neurons, la unidad que usa Cloudflare.
// No sabe quién es nadie ni qué dijo: recibe un código que cambia todos los días y cuánto gastó.

export type Que = "mensaje" | "voz";
export type Motivo =
  // Esta conexión ya gastó lo suyo por hoy.
  | "conexion"
  // Entre todos se gastó lo de esta hora.
  | "hora"
  // Entre todos se gastó lo del día para pasar voces a texto.
  | "voz"
  // Esta conexión mandó varias voces a la vez.
  | "a_la_vez";

// El cupo entero son 10.000 por día. Un mensaje escrito gasta unos 15, y uno hablado de 3 segundos, 2 más.
export const TOPES = {
  // Por día: unos 60 mensajes, o cerca de 6 partidas. Lo comparten quienes juegan en la misma red.
  conexion: 900,
  // Un cuarto del cupo.
  hora: 2_500,
  // Un tercio del cupo.
  voz: 3_300,
  // Lo que dura un audio se sabe recién después de pasarlo a texto. Así no se cuelan muchos largos juntos.
  vocesALaVez: 3,
};
// Lo que se aparta antes de preguntar: una voz, lo que gasta la más larga. Después se corrige con lo que gastó de verdad.
export const APARTA: Record<Que, number> = { mensaje: 20, voz: 18 };
// Si una voz no terminó en este tiempo, en milisegundos, ya no se cuenta como que está en curso.
const EN_CURSO = 30_000;

const HORA = 3_600_000;
const DIA = 24 * HORA;
// Cloudflare vuelve a dar el cupo a las 00:00 de Londres, las 21 de Argentina.
export const diaDe = (ahora: number) => Math.floor(ahora / DIA);

export interface Guardado {
  get(clave: string): number | undefined;
  put(clave: string, valor: number): void;
}

// Cuándo se pidió, para corregir el gasto en el día y la hora que corresponden.
export interface Apartado {
  dia: number;
  hora: number;
}

export class Reparto {
  private enCurso = new Map<string, number[]>();
  constructor(
    private guardado: Guardado,
    // Borra todo y deja dicho cuándo volver a borrar.
    private empezarDia: (termina: number) => void,
  ) {}

  apartar(quien: string, que: Que, ahora: number): Apartado | Motivo {
    const dia = diaDe(ahora);
    if (this.guardado.get("dia") !== dia) {
      this.empezarDia((dia + 1) * DIA);
      this.guardado.put("dia", dia);
      this.enCurso.clear();
    }
    const cuando = { dia, hora: Math.floor(ahora / HORA) };
    const cuesta = APARTA[que];
    const cuentas = this.cuentas(quien, que, cuando);
    // Si no hay lugar no se anota nada: insistir no gasta.
    // Para hablar tiene que haber lugar también para mandar después lo que se dijo.
    for (const { clave, tope, motivo } of cuentas) {
      const haceFalta = cuesta + (que === "voz" && motivo !== "voz" ? APARTA.mensaje : 0);
      if (this.lleva(clave) + haceFalta > tope) return motivo;
    }
    if (que === "voz") {
      const abiertas = (this.enCurso.get(quien) ?? []).filter((desde) => ahora - desde < EN_CURSO);
      if (abiertas.length >= TOPES.vocesALaVez) return "a_la_vez";
      this.enCurso.set(quien, [...abiertas, ahora]);
    }
    for (const { clave } of cuentas) this.guardado.put(clave, this.lleva(clave) + cuesta);
    return cuando;
  }

  // Cambia lo que se había apartado por lo que gastó. Si no se sabe cuánto fue, queda lo apartado.
  corregir(quien: string, que: Que, cuando: Apartado, gasto: number | null): void {
    if (que === "voz") this.enCurso.set(quien, (this.enCurso.get(quien) ?? []).slice(1));
    // Si mientras tanto cambió el día, ya se borró.
    if (gasto === null || this.guardado.get("dia") !== cuando.dia) return;
    for (const { clave } of this.cuentas(quien, que, cuando)) {
      this.guardado.put(clave, Math.max(0, this.lleva(clave) - APARTA[que] + gasto));
    }
  }

  private lleva = (clave: string) => this.guardado.get(clave) ?? 0;

  private cuentas(quien: string, que: Que, { hora }: Apartado): { clave: string; tope: number; motivo: Motivo }[] {
    return [
      { clave: `conexion ${quien}`, tope: TOPES.conexion, motivo: "conexion" },
      { clave: `hora ${hora}`, tope: TOPES.hora, motivo: "hora" },
      ...(que === "voz" ? [{ clave: "voz", tope: TOPES.voz, motivo: "voz" } as const] : []),
    ];
  }
}
