import { esEnElAula, type Acto } from "../cinematica/entradas";
import { pasos, type Suena } from "../cinematica/ruidos";
import { limitar, MAXIMO, MINIMO } from "../reglas/puntos";
import type { Actitud, Escena, Final, Partida, Suceso, Turno } from "../reglas/tipos";
import { RECREO, SILENCIO, type Fundido } from "../sonido/mezclas";
import { charla, interfaz, lengua } from "../textos";
import { oraciones, sinPreguntas } from "../voz/oraciones";

export type Tono = "positivo" | "negativo" | "neutro";

// Un indicador después de una respuesta: cuánto vale y cuánto se movió.
export interface Medida {
  valor: number;
  cambio: number;
}

export interface Medidas {
  confianza: Medida;
  amistad: Medida;
}

// Cerca del cero todavía no hay nada decidido.
const ZONA_NEUTRA = 20;
export const tonoDelValor = (valor: number): Tono =>
  valor > ZONA_NEUTRA ? "positivo" : valor < -ZONA_NEUTRA ? "negativo" : "neutro";
export const tonoDelCambio = (cambio: number): Tono => (cambio > 0 ? "positivo" : cambio < 0 ? "negativo" : "neutro");

// Qué tan tenso está el despacho. En 0, un día nublado. En 3, casi no hay luz.
export type Tension = 0 | 1 | 2 | 3;

// Sigue solo a la confianza, que ya está a la vista. Que Norma pregunte "¿Estás segura?" no oscurece:
// sería una pista de que conviene echarse atrás.
export function tensionDe(partida: Partida, anterior: Tension): Tension {
  const { final, oportunidad, confianza } = partida;
  // Si Norma corta la charla, ya se sabe cómo termina. Los otros finales no se adelantan.
  if (final) return final.id === "insulto" || final.id === "no_explica" ? 3 : anterior;
  if (oportunidad === "abierta") return 3;
  return confianza <= -50 ? 2 : confianza < -ZONA_NEUTRA ? 1 : 0;
}

// La cara de Norma. Como la luz, solo repite lo que ya dicen los indicadores.
export type Gesto = "seria" | "enojada" | "conforme";

export function gestoDe({ final, confirmando }: Partida, tension: Tension, cambio: number): Gesto {
  if (final) return tension === 3 ? "enojada" : "seria";
  // "¿Estás segura?" va sin ninguna pista en la cara.
  if (confirmando) return "seria";
  if (cambio > 0) return tension < 2 ? "conforme" : "seria";
  return cambio < 0 || tension >= 2 ? "enojada" : "seria";
}

// Hacia dónde mira Juli: a Norma, con la puerta al costado, al escritorio o a quien entra.
// En la repetición y cuando la seño les habla a todos, lo que se ve es el aula.
export type Mirada = "norma" | "escritorio" | "puerta" | "aula";

// Levanta la vista cuando Norma habla o cuando se ve a Bruno. La baja solo si pasa algo sobre el escritorio.
export const miradaDe = ({ de, mira }: Pagina, anterior: Mirada): Mirada => mira ?? (de === "norma" ? "norma" : anterior);

// Lo que se ve de Bruno en el vidrio de la puerta. Las pistas son su actitud, y nunca mienten.
export type Silueta = "quieto" | Actitud | "nadie";

// La primera vez Bruno cambia de posición. Si ya estaba así, insiste.
export type GestoDeBruno = "hace" | "insiste";

// Cuándo toca el vidrio o solloza, en segundos. Va a la par de los cuadros que se ven, en ambiente.css.
export const TOQUES: Record<GestoDeBruno, readonly [number, number]> = { hace: [2, 2.3], insiste: [1, 1.3] };

// Sin voz, cuánto tarda alguien en decir algo, en milisegundos. Es lo que mueve la boca y lo que tarda en escribirse.
// Quien lee va a su ritmo, así que nunca es largo.
export const tiempoDeHabla = (texto: string) => Math.min(4000, texto.length * 30);

// Lo que se lee en voz alta, como "Norma confía más" o "Bruno se aleja un poco".
export function describir(quien: "norma" | "bruno", cambio: number): string {
  const textos = interfaz.signos[quien];
  const nombre = interfaz.personajes[quien];
  if (cambio === 0) return `${nombre} ${textos.igual}`;
  const fuerza = Math.abs(cambio) > 40 ? 2 : Math.abs(cambio) > 20 ? 1 : 0;
  return [nombre, cambio > 0 ? textos.sube : textos.baja, interfaz.signos.intensidad[fuerza]].filter(Boolean).join(" ");
}

export type Hablante = "norma" | "bruno" | "sofi" | "seno";

// Lo que entra en la caja de diálogo de una vez.
export interface Pagina {
  de: Hablante | "narracion";
  texto: string;
  // Si ya se dijo antes: aparece entero y sin voz.
  yaDicha?: boolean;
  // Lo que se ve mientras se lee, si no está en el texto. Es para el lector de pantalla.
  seVe?: string;
  // Si hace falta mirar algo en particular mientras se lee.
  mira?: Mirada;
  // Si cambia lo que se ve en el vidrio.
  silueta?: Silueta;
  // Si alguien entra o se repite lo que pasó.
  acto?: Acto;
  // Si Norma hace algo con las manos. Se ve recién cuando se cuenta.
  gesto?: GestoDeManos;
  // Lo que se oye. Se corta al pasar de página.
  suena?: readonly Suena[];
  // Si cambia lo que se oye de fondo. Sigue hasta que otra página lo cambie.
  fondo?: Fundido;
}

// Bruno se mueve detrás de la puerta mientras Norma habla. Nadie lo cuenta: se ve y se oye.
const conBrunoAtras = (dice: string, bruno: Actitud, seVe: string): Pagina => ({
  de: "norma",
  texto: dice,
  silueta: bruno,
  seVe,
});

export const enElPasillo = (bruno: Actitud): Pagina[] => [
  { de: "bruno", texto: charla.pasillo[bruno].dice, seVe: charla.pasillo[bruno].hace },
];

export function enElDespacho(bruno: Actitud): Pagina[] {
  const [saludo, afuera, pedido] = charla.apertura;
  return [
    // La vista empieza en las libretas y sube hasta Norma.
    { de: "narracion", texto: charla.entrada, mira: "norma", suena: [{ cuando: 0, ruido: "puerta" }, ...pasos(0.5, 3)] },
    { de: "norma", texto: saludo },
    conBrunoAtras(afuera, bruno, charla.silueta[bruno]),
    { de: "norma", texto: pedido },
  ];
}

// La lapicera y la mano sobre la libreta.
export type GestoDeManos = Exclude<Escena, "silueta" | "timbre">;

// La tapa salta en la mitad del movimiento y cierra al final.
const RUIDO_DE_MANOS: Record<GestoDeManos, readonly Suena[]> = {
  destapa: [{ cuando: 0.75, ruido: "destapa" }],
  tapa: [{ cuando: 1.05, ruido: "tapa" }],
  apoya_mano: [{ cuando: 0.15, ruido: "mano" }],
  saca_mano: [],
};

// Mientras Norma piensa, se oye el reloj de la pared. Alcanza para medio minuto.
export const RELOJ: readonly Suena[] = Array.from({ length: 60 }, (_, i) => ({
  cuando: 0.6 + i * 0.5,
  ruido: i % 2 ? "tac" : "tic",
}));

// Si Norma citó a los padres, el cuaderno que se abre y la lapicera. La música del resultado va de fondo.
// Va a la par de lo que se ve: el de Bruno se abre después.
export function ruidosDelResultado({ libretas: { juli, bruno } }: Final): Suena[] {
  const cuaderno = (abre: number): Suena[] => [
    { cuando: abre, ruido: "hoja" },
    ...Array.from({ length: 12 }, (_, i): Suena => ({ cuando: abre + 1.3 + i * 0.15, ruido: "trazo" })),
  ];
  return [...(juli ? cuaderno(0.5) : []), ...(bruno ? cuaderno(1.4) : [])];
}

export interface Reaccion {
  entendido: string;
  medidas: Medidas;
}

// Qué se entendió de una respuesta y cómo cayó.
export function reaccionDe(antes: Partida, { partida, sucesos }: Turno): Reaccion | null {
  const signos = sucesos.find((suceso) => suceso.tipo === "signos");
  if (!signos) return null;
  // Si la partida terminó, sus números ya son los del final. Todavía no se muestran.
  const [confianza, amistad] = partida.final
    ? [limitar(antes.confianza + signos.norma), limitar(antes.amistad + signos.bruno)]
    : [partida.confianza, partida.amistad];
  return {
    entendido: signos.hechos.map((hecho) => charla.hechos[hecho]).join(", "),
    medidas: {
      confianza: { valor: confianza, cambio: confianza - antes.confianza },
      amistad: { valor: amistad, cambio: amistad - antes.amistad },
    },
  };
}

// Pasa lo que decidieron las reglas a lo que se lee, en el mismo orden.
// La IA ya incluye la pregunta en su respuesta. A las sugeridas se la agrega el juego.
// Si lo que sigue es el timbre, esa pregunta sobra: la que hay que contestar es la última.
export function contar(
  sucesos: readonly Suceso[],
  bruno: Actitud,
  reaccion: string,
  conPregunta: boolean,
): Pagina[] {
  const termina = sucesos.some(({ tipo }) => tipo === "final");
  const insiste = sucesos.some((suceso) => suceso.tipo === "escena" && suceso.escena === "silueta");
  let callada = false;
  const dice = (texto: string): Pagina =>
    insiste ? conBrunoAtras(texto, bruno, charla.siluetaDespues[bruno]) : { de: "norma", texto };
  return sucesos.flatMap((suceso): Pagina[] => {
    switch (suceso.tipo) {
      case "reaccion": {
        const pregunta = conPregunta && suceso.pregunta ? charla.preguntas[suceso.pregunta] : "";
        const reacciona = suceso.pregunta || conPregunta ? reaccion : sinPreguntas(reaccion);
        const texto = [reacciona, pregunta].filter(Boolean).join(" ");
        callada = !texto;
        return callada ? [] : [dice(texto)];
      }
      case "norma":
        // Con lo último que dice, se deja de oír el recreo.
        // Si solo había preguntado, Bruno se mueve recién acá.
        if (callada) return [dice(charla.frasesDeNorma[suceso.frase])];
        return [{ de: "norma", texto: charla.frasesDeNorma[suceso.frase], ...(termina && { fondo: SILENCIO }) }];
      case "escena":
        // Va con lo que dice Norma.
        if (suceso.escena === "silueta") return [];
        if (suceso.escena === "timbre") {
          return [{ de: "narracion", texto: charla.escenas.timbre, suena: [{ cuando: 0, ruido: "timbre" }], fondo: RECREO }];
        }
        return [
          {
            de: "narracion",
            texto: charla.escenas[suceso.escena],
            mira: "escritorio",
            gesto: suceso.escena,
            suena: RUIDO_DE_MANOS[suceso.escena],
          },
        ];
      // Los signos van en los indicadores, y el final tiene su propio momento.
      case "signos":
      case "final":
        return [];
    }
  });
}

// Parte un texto en páginas que entren en la caja. Corta entre oraciones y, si una sola no entra,
// en una coma o entre palabras.
export function partir(texto: string, entra: (texto: string) => boolean): string[] {
  const paginas: string[] = [];
  let actual = "";
  for (const oracion of oraciones(texto)) {
    const junto = actual ? `${actual} ${oracion}` : oracion;
    if (entra(junto)) {
      actual = junto;
      continue;
    }
    if (actual) paginas.push(actual);
    actual = oracion;
    while (!entra(actual)) {
      const corte = dondeCortar(actual, entra);
      if (!corte) break;
      paginas.push(actual.slice(0, corte));
      actual = actual.slice(corte + 1);
    }
  }
  return actual ? [...paginas, actual] : paginas;
}

function dondeCortar(texto: string, entra: (texto: string) => boolean): number {
  let espacio = 0;
  let coma = 0;
  for (const { index } of texto.matchAll(/ /g)) {
    if (!entra(texto.slice(0, index))) break;
    espacio = index;
    if (/[,;:]$/.test(texto.slice(0, index))) coma = index;
  }
  return coma > espacio / 2 ? coma : espacio;
}

// Lo que ocupa varias páginas. Lo que se mueve o suena va una sola vez, en la primera.
export const porPartes = ({ seVe, silueta, suena, ...pagina }: Pagina, partes: readonly string[]): Pagina[] =>
  partes.map((texto, i) => ({ ...pagina, texto, ...(i === 0 && { seVe, silueta, suena }) }));

// Separa lo que se lee de lo último que dice Norma, que queda a la vista mientras se contesta.
export const hastaLaPregunta = (lineas: readonly Pagina[]): { paginas: Pagina[]; pregunta: Pagina } => ({
  paginas: lineas.slice(0, -1),
  pregunta: lineas.at(-1)!,
});

// Si hay que volver a contestar, la pregunta queda a la vista, pero Norma no la dice otra vez.
export const yaPreguntado = ({ texto }: Pagina): Pagina => ({
  de: "norma",
  texto: lengua.preguntasDe(texto).at(-1) ?? texto,
  yaDicha: true,
});

export const narrar = (textos: readonly string[]): Pagina[] => textos.map((texto) => ({ de: "narracion", texto }));

// Un párrafo del final, con lo que se ve mientras se lee.
export interface Parrafo {
  texto: string;
  acto?: Acto;
  // Si lo dice alguien, y qué hace mientras tanto.
  de?: Hablante;
  seVe?: string;
}

// Cuando alguien entra, ya no queda nadie detrás del vidrio. Si Norma cortó la charla, Bruno sigue ahí.
export const narrarElFinal = (parrafos: readonly Parrafo[]): Pagina[] =>
  parrafos.map(({ acto, de, ...lo }): Pagina =>
    acto
      ? { ...lo, de: de ?? "narracion", acto, mira: esEnElAula(acto) ? "aula" : "puerta", silueta: "nadie", fondo: SILENCIO }
      : { ...lo, de: de ?? "narracion", mira: "norma", fondo: SILENCIO },
  );

// Las reglas cuentan de -100 a 100. En pantalla se ve de 0% a 100%.
const deCien = (puntos: number) => Math.round((puntos / (MAXIMO - MINIMO)) * 100);
export const porcentaje = (valor: number) => `${deCien(valor - MINIMO)}%`;
export function movimiento(cambio: number): string {
  const puntos = deCien(cambio);
  return puntos > 0 ? `+${puntos}` : puntos < 0 ? String(puntos) : "=";
}
