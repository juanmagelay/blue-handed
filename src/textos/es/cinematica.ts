import type { IdPlano } from "../../cinematica/planos";

export const titulo = "Lo que pasó en el aula";
export const saltear = "Saltear";

// Lo que dice el lector de pantalla en cada plano. No cuenta quién volcó el frasco: tampoco se ve.
export const planos: Record<IdPlano, string> = {
  mesa: "Una mesa chica, desde arriba. Tu hoja y la de Bruno no entran. En el medio hay un frasco abierto de acrílico azul.",
  discuten: "Bruno y vos discuten, los dos igual de enojados. Los demás se dan vuelta a mirar.",
  se_arreglan: "Bruno afloja los hombros y empieza a correr su hoja. Todos vuelven a lo suyo, menos una compañera.",
  apoya: "Apoyás tu hoja con las dos manos. Se oye un golpe.",
  derrame: "El frasco está volcado y la pintura avanza sobre las hojas.",
  frena: "Frenás el acrílico con las manos y levantás la hoja de Bruno por los bordes.",
  grito: "Bruno grita. La seño se da vuelta.",
  azules: "Ve cuatro manos azules, y a Bruno llorando.",
};
