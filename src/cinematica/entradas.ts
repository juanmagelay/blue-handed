import { pasos, type Suena } from "./ruidos";

// Quién cruza la puerta de la dirección al final, y qué hace al llegar.

export type Acto =
  | "bruno_no_sabe"
  | "bruno_acusa"
  | "sofi"
  | "sofi_y_la_seno"
  | "la_seno"
  | "bruno_se_mira_el_codo"
  | "bruno_baja_la_mano"
  | EnElAula;

// Lo que no es en la puerta: se vuelve a ver lo que pasó, desde el lugar de Sofi, o la seño les habla a todos.
export type EnElAula = "repeticion" | "en_el_aula";
export const esEnElAula = (acto: Acto): acto is EnElAula => acto === "repeticion" || acto === "en_el_aula";

// Cada movimiento es una tira de cuadros. El último cuadro es cómo queda.
export type Tira =
  | "puerta-abre"
  | "carla-entra"
  | "sofi-entra"
  | "bruno-duda"
  | "bruno-acusa"
  | "bruno-codo"
  | "bruno-baja";

// Bruno en el pasillo, según cómo está.
export type TiraDelPasillo = "pasillo-duda" | "pasillo-acusa";

// Quién dice algo mientras se lo ve, y en qué tira. Los demás movimientos son sin hablar.
const HABLAN: Partial<Record<Tira | TiraDelPasillo, "bruno" | "sofi" | "seno">> = {
  "pasillo-duda": "bruno",
  "pasillo-acusa": "bruno",
  "bruno-duda": "bruno",
  "bruno-acusa": "bruno",
  "sofi-entra": "sofi",
  "carla-entra": "seno",
};
export const boca = (tira: Tira | TiraDelPasillo) => HABLAN[tira] ?? null;

export interface Capa {
  tira: Tira;
  // Cuándo empieza a moverse, en segundos. Si ya estaba ahí, nada.
  empieza: number | null;
}

const LLEGAN: Record<Exclude<Acto, EnElAula>, readonly Tira[]> = {
  bruno_no_sabe: ["bruno-duda"],
  bruno_acusa: ["bruno-acusa"],
  sofi: ["sofi-entra"],
  sofi_y_la_seno: ["sofi-entra", "carla-entra"],
  la_seno: ["carla-entra"],
  bruno_se_mira_el_codo: ["bruno-codo"],
  bruno_baja_la_mano: ["bruno-baja"],
};

// Del fondo hacia adelante. Bruno queda más cerca.
const ORDEN: readonly Tira[] = [
  "puerta-abre",
  "carla-entra",
  "sofi-entra",
  "bruno-duda",
  "bruno-acusa",
  "bruno-codo",
  "bruno-baja",
];

const quien = (tira: Tira) => tira.split("-")[0];
const TARDA_LA_PUERTA = 0.3;
const ENTRE_UNO_Y_OTRO = 0.4;

// Los que ya entraron se quedan. El primero que llega abre la puerta.
export function entrar(estaban: readonly Tira[], acto: Exclude<Acto, EnElAula>): Capa[] {
  const nuevos = LLEGAN[acto].filter((tira) => !estaban.includes(tira));
  const siguen = estaban.filter((tira) => !nuevos.some((nuevo) => quien(nuevo) === quien(tira)));
  const cerrada = !estaban.length;
  return [
    ...(cerrada ? [{ tira: "puerta-abre" as const, empieza: 0 }] : []),
    ...siguen.map((tira) => ({ tira, empieza: null })),
    ...nuevos.map((tira, i) => ({ tira, empieza: (cerrada ? TARDA_LA_PUERTA : 0) + i * ENTRE_UNO_Y_OTRO })),
  ].toSorted((a, b) => ORDEN.indexOf(a.tira) - ORDEN.indexOf(b.tira));
}

const CAMINAN: readonly Tira[] = ["carla-entra", "sofi-entra", "bruno-duda", "bruno-acusa"];

// La puerta y los pasos, a la par de lo que se ve.
export const ruidosAlEntrar = (capas: readonly Capa[]): Suena[] =>
  capas.flatMap(({ tira, empieza }): Suena[] => {
    if (empieza === null) return [];
    if (tira === "puerta-abre") return [{ cuando: empieza, ruido: "puerta" }];
    return CAMINAN.includes(tira) ? pasos(empieza + 0.1, 4) : [];
  });
