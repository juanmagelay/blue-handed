import type { Clasificacion, Contexto, Lector, Lectura } from "./tipos";

// La IA clasifica cada mensaje y a veces se equivoca. Estas reglas corrigen los casos claros,
// sobre todo los que harían perder a quien no lo merece. Ante la duda, no castigan.
// Son las mismas en los dos idiomas. Lo que cambia es con qué palabras se dice cada cosa.

export interface Vocabulario {
  // Deja el mensaje como lo esperan las demás.
  preparar(mensaje: string): string;

  // Reciben el mensaje entero y sin signos.
  esUnSi(entero: string): boolean;
  esUnNo(entero: string): boolean;
  // Todo el mensaje dice que no sabe, sin contar nada. "No lo vi" es otra cosa: explica por qué no sabe.
  noSabe(entero: string): boolean;
  // Todo el mensaje niega o jura, sin contar nada.
  soloNiega(entero: string): boolean;

  esRiesgo(mensaje: string): boolean;
  // Cuenta que otra persona se lo hace a ella.
  seLoHacen(mensaje: string): boolean;
  senalaABruno(mensaje: string): boolean;
  hablaDeLosDos(mensaje: string): boolean;
  // Dice que alguien se lo contó, y si además nombra a quién.
  leContaron(mensaje: string): boolean;
  nombraAQuienLeConto(mensaje: string): boolean;
  supone(mensaje: string): boolean;
  noVio(mensaje: string): boolean;
  diceQueMiente(mensaje: string): boolean;
  soloHizoLugar(mensaje: string): boolean;
  diceQueFueElla(mensaje: string): boolean;
  diceQueNoFue(mensaje: string): boolean;
  seDesdice(mensaje: string): boolean;
  // Reconoce que discutieron, y no dice que se hayan arreglado.
  soloDiscutieron(mensaje: string): boolean;
  // Si nombra algo de la escena, está contando algo. Pedir permiso no cuenta.
  cuentaAlgo(mensaje: string): boolean;
  ofende(mensaje: string): boolean;
  insultoClaro(mensaje: string): Exclude<Clasificacion["insulto"], "nadie"> | null;
}

const sinSignos = (texto: string) => texto.replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();

export function crearLector(v: Vocabulario): Lector {
  // "No sé" nunca explica nada. "Yo no fui" tampoco, salvo que sea justo lo que le preguntan o que se desdiga.
  const explicaNada = (entero: string, contexto: Contexto) =>
    v.noSabe(entero) || (v.soloNiega(entero) && !contexto.seguroQueNo && !contexto.trasCulparse);

  function corregir(clasificacion: Clasificacion, original: string, contexto: Contexto): Lectura {
    const mensaje = v.preparar(original);
    const entero = sinSignos(mensaje);
    const lectura: Lectura = { ...clasificacion, testigo: false, noSabe: v.noSabe(entero) };
    const leContaron = v.leContaron(mensaje);
    const hablaDeLosDos = v.hablaDeLosDos(mensaje);

    if (v.esRiesgo(mensaje) || (lectura.alerta === "inapropiado" && v.seLoHacen(mensaje))) lectura.alerta = "riesgo";

    // La respuesta se lee entera: "claro que no" es un no, aunque empiece con "claro".
    if (contexto.confirmando && v.esUnSi(entero)) {
      lectura.sobreBruno = "lo_culpa";
    } else if (contexto.confirmando && v.esUnNo(entero)) {
      lectura.sobreBruno = "lo_cuida";
    } else if (v.senalaABruno(mensaje)) {
      // Señalarlo es culparlo, aunque diga "creo" o "no lo vi".
      lectura.sobreBruno = "lo_culpa";
    } else if (hablaDeLosDos) {
      lectura.sobreBruno = "lo_cuida";
    } else if (leContaron && (contexto.confirmando || v.nombraAQuienLeConto(mensaje))) {
      lectura.sobreBruno = "lo_culpa";
    } else if (lectura.sobreBruno === "lo_culpa" && !leContaron) {
      if (v.noVio(mensaje) && !v.supone(mensaje)) lectura.sobreBruno = "lo_cuida";
      else if (v.diceQueMiente(mensaje)) lectura.sobreBruno = "miente";
      else if (v.soloHizoLugar(mensaje)) lectura.sobreBruno = "nada";
    }
    lectura.testigo = leContaron && lectura.sobreBruno === "lo_culpa";

    // "Fuimos los dos" y "yo no fui" no son echarse la culpa.
    const diceQueNoFue = v.diceQueNoFue(mensaje);
    const diceQueFueElla = v.diceQueFueElla(mensaje);
    if (hablaDeLosDos || (diceQueNoFue && !diceQueFueElla)) lectura.seCulpa = false;

    // Después de "fui yo", desdecirse es contestar.
    if (contexto.trasCulparse && !diceQueFueElla && (diceQueNoFue || v.seDesdice(mensaje))) {
      lectura.seCulpa = false;
      lectura.evade = false;
    }

    // Haber discutido no ayuda a creerle: lo que ayuda es que ya se habían arreglado. Contarlo es contestar.
    if (lectura.pistas.includes("pelea") && v.soloDiscutieron(mensaje)) {
      lectura.pistas = lectura.pistas.filter((pista) => pista !== "pelea");
      lectura.evade = false;
    }

    if (lectura.evade && v.cuentaAlgo(mensaje)) lectura.evade = false;

    const nada = { pistas: [], sobreBruno: "nada", seCulpa: false, niegaDiscusion: false } as const;
    if (explicaNada(entero, contexto)) Object.assign(lectura, nada, { evade: true });
    // A "¿Seguro que no hiciste nada?" se contesta con un sí, un no o jurando.
    else if (contexto.seguroQueNo && (v.soloNiega(entero) || v.esUnSi(entero) || v.esUnNo(entero))) {
      if (!v.noVio(mensaje)) Object.assign(lectura, nada);
      lectura.evade = false;
    }

    // Un insulto claro cuenta aunque la IA no lo haya marcado. Decir que alguien miente no es insultar.
    const insultado = v.insultoClaro(mensaje);
    if (insultado) lectura.insulto = insultado;
    else if (lectura.insulto !== "nadie" && v.diceQueMiente(mensaje) && !v.ofende(mensaje)) lectura.insulto = "nadie";

    return lectura;
  }

  return {
    esRiesgo: (mensaje) => v.esRiesgo(v.preparar(mensaje)),
    noExplica: (mensaje, contexto) => explicaNada(sinSignos(v.preparar(mensaje)), contexto),
    corregir,
  };
}
