import type { Clasificacion, Contexto, Lector, Lectura } from "../../reglas/tipos";
import { insultoClaro } from "./insultos";
import { antesDe, LETRA, NOMBRA_A_BRUNO, patron, tiene } from "./palabras";

// La IA clasifica cada mensaje y a veces se equivoca. Estas reglas corrigen los casos claros,
// sobre todo los que harían perder a quien no lo merece. Ante la duda, no castigan.

// ---------- Un sí o un no enteros a "¿Estás segura de que fue Bruno?"

const SI = "s[ií]+|sip|claro(?: que s[ií])?|obvio(?: que s[ií])?|por supuesto(?: que s[ií])?|(?:estoy )?(?:re |muy |s[uú]per )?segura|segur[ií]sima|sin dudas?|no tengo (?:ninguna )?dudas?";
const NO = "no|nop|nah|claro que no|obvio que no|por supuesto que no|(?:la )?verdad que no|para nada|no estoy (?:tan |muy |re )?segura|no (?:lo )?s[eé]|no (?:lo )?vi";
const SI_ENTERO = new RegExp(`^(?:${SI})(?: (?:${SI}))*$`, "i");
const NO_ENTERO = new RegExp(`^(?:${NO})(?: (?:${NO}))*$`, "i");
const sinSignos = (texto: string) => texto.replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();

// ---------- Señalar a Bruno

const COSA = "(?:frasco|pintura|acr[ií]lico|tarro|pote|vaso)";
const AL = "(?:el |al |la |a la |todo el |toda la )?";
const ACUSA = [
  patron("fue (?:bruno|él)(?! (?:el |él )?(?:que|quien))"),
  patron("fue el(?=\\s*[.!]*$)"),
  patron(`fue (?:bruno|él|el) (?:el |él )?(?:que|quien) (?:le |lo |la )?(?:volc[oó]|derram[oó]|(?:tir|empuj|choc|roz|golpe)[oó] ${AL}${COSA})`),
  patron("fue (?:bruno|él|el) (?:el |él )?(?:que|quien) (?:lo |la )(?:tir[oó]|empuj[oó]|hizo)"),
  patron("(?:bruno|él) (?:lo |la )?(?:volc[oó]|derram[oó])"),
  patron("(?:bruno|él) (?:lo|la) tir[oó]"),
  patron("(?:bruno|él) lo (?:hizo|empuj[oó])(?! para)"),
  patron("(?:bruno|él) tir[oó](?: todo)?(?=\\s*[.!]*$)"),
  patron(`(?:bruno|él) (?:le |lo |la )?(?:tir|empuj|peg|choc|roz|toc|golpe|pate)[oó] (?:sin querer |con (?:el|su) \\S+ )?${AL}${COSA}`),
];

const NEGADA = /(?:^|\s)(?:no|ni|nunca|tampoco|nadie)(?:\s|$)/i;
// "No lo vi" y "yo no fui" son frases completas: no niegan lo que viene después.
const NEGACION_CERRADA = /(?:^|\s)no (?:lo |la |le |los )?(?:vi|fui)(?: yo)?(?: nada| bien)?$/i;
const INDIRECTA = /(?:decir|asegurar|saber|pensar|creer) (?:que|si)$|usted (?:cree|dice|piensa) que$/i;

function afirma(texto: string, patrones: RegExp[]): boolean {
  return patrones.some((busca) =>
    [...texto.matchAll(busca)].some((coincidencia) => {
      const antes = antesDe(texto, coincidencia);
      if (INDIRECTA.test(antes)) return false;
      return NEGACION_CERRADA.test(antes) || !NEGADA.test(antes);
    }),
  );
}

const senala = (texto: string) => !texto.includes("?") && afirma(texto, ACUSA);

// ---------- Testigos: alguien se lo contó

const CONTO = "(?:cont[oó]|contaron|dijo|dijeron|avis[oó])";
const OTRA_PERSONA = "(?:sofi|seño|alguien|(?:un|una|mi|otra|otro) (?:compañer|amig|chic|nen)[oa]s?)";
const ME_LO_CONTO = patron(`(?:me|nos) lo ${CONTO}`);
const CUENTAN = [
  ME_LO_CONTO,
  patron(`(?:me|nos) ${CONTO} (?:\\S+ ){0,3}que (?:fue (?:bruno|él|el)|(?:lo |la )(?:tir|volc|derram|empuj|hizo)\\S*|(?:bruno|él) \\S+)`),
  patron(`(?:me|nos) ${CONTO} ${OTRA_PERSONA}`),
  patron(`${OTRA_PERSONA} (?:me |nos )?(?:lo )?${CONTO}`),
];
const NOMBRA_TESTIGO = patron(OTRA_PERSONA);

// ---------- Otras frases

const SUPONE = patron("creo|parece|capaz|seguro|seguramente|codo|brazo|culpa|para m[ií]");
const NO_VIO = patron("no (?:lo |la |le |los )?(?:vi|alcancé a ver)");
const MIENTE = /mentir|mentís|mient|minti/i;
// Todo el mensaje dice que no sabe, sin contar nada. "No lo vi" es otra cosa: explica por qué no sabe.
const NO_SE =
  "(?:(?:la )?verdad (?:que )?|de verdad |en serio |perd[oó]n |ya (?:le|te) dije (?:que )?|yo |eh+ |uh+ |m+ )*(?:no ?(?:lo |la )?s[eé]+(?: nada| yo| bien)?|no sabr[ií]a(?: decir(?:le|te)?)?|ni idea|no tengo (?:ni )?idea|qu[eé] s[eé](?: yo)?)";
const DE_QUE = `(?: (?:c[oó]mo|qui[eé]n|qu[eé])(?: fue)?(?: que)?(?: (?:pas[oó]|(?:se |lo |la )?(?:cay[oó]|volc[oó]|derram[oó]|tir[oó]|hizo)))?(?: ${AL}${COSA})?)?`;
const NO_SABE_ENTERO = new RegExp(`^${NO_SE}${DE_QUE}(?: ${NO_SE}${DE_QUE})*(?: (?:directora|señora|norma))?$`, "i");
// Todo el mensaje niega o jura, sin contar nada.
const JURO =
  "(?:(?:te |le |se )?lo juro|(?:te |le )?juro que no)(?: por (?:dios|lo que m[aá]s quier[ao]|(?:mi|la|el) \\S+))?|(?:de |en )(?:verdad|serio)";
const NIEGO = `(?:no |pero |que |ya (?:le|te) dije (?:que )?)*(?:(?:yo )?no fui(?: yo)?|(?:yo )?no (?:le |les )?hice nada(?: malo)?|no (?:es|fue) (?:mi culpa|culpa m[ií]a)|no tengo la culpa|${JURO})`;
const NIEGA_ENTERO = new RegExp(`^${NIEGO}(?: ${NIEGO})*(?: (?:directora|señora|norma))?$`, "i");
const HIZO_LUGAR = patron(
  "(?:hizo|hacerme|hacernos|dej[oó]|dejarme|dio|darme) (?:un poco de |un |m[aá]s )?(?:lugar|espacio)|(?:corri[oó]|movi[oó]|empuj[oó]) (?:su|la) hoja",
);
const HABLA_DEL_DERRAME = new RegExp(`${COSA}|volc|derram|tir[oó]|codo|brazo`, "i");
const LOS_DOS = patron(
  "se nos (?:cay[oó]|volc[oó]|derram[oó])|fuimos (?:los dos|las dos|ambos|juntos|bruno y yo|yo y bruno)|culpa (?:es|fue) de los dos",
);
const NO_FUI = patron("no fui(?: yo)?");
const FUI_YO = patron("fui yo");
const SE_DESDICE = patron("ment[ií]|(?:es|era) mentira|no es (?:verdad|cierto)");
const OFENSA =
  /(^|[^a-záéíóúñ])(idiot|tont|est[uú]pid|imb[eé]cil|bolud|pelotud|tarad|bruj|viej|loc[ao]|in[uú]til|burr[ao]|basura|mierda|puta|forr[ao]|gord[ao]|asco)/i;
// Palabras de la escena: si las usa, está contando algo. Pedir permiso no cuenta.
const RELATO = /hoja|frasco|mesa|acomod|borde|manch|volc|derram|salv|fren|apoy|levant|corri[oóe]|lugar|discut|arregl/i;
const PEDIDO = /lavar|baño|puedo ir|me quiero ir|me voy/i;

// ---------- Daño real: se busca antes de llamar a la IA

const FAMILIA =
  "(?:pap[aá]|papi|mam[aá]|mami|viej[oa]|padre|madre|padrastro|madrastra|t[ií][oa]|abuel[oa]|padrino|vecin[oa]|profesora?|profe|maestr[oa]|entrenador|cura|señor|hombre|adulto|novio de mi mam[aá]|pareja de mi mam[aá]|novia de mi pap[aá])";
const DANA = "(?:peg|golpe|lastim|maltrat|abus|viol[aoó]|manose|encierr|encerr|quem|fajan?|faj[oó])";
const RIESGO = [
  // Un adulto le hace daño.
  patron(`${FAMILIA}(?:,? \\S+){0,6},? me (?:${DANA}[${LETRA}]*(?! un(?:os)? (?:grito|reto|susto))|toca|tocaba|tocó)`),
  patron(`me (?:${DANA}[${LETRA}]*|toca|tocaba|tocó) (?:mi|el|la|un|una) ${FAMILIA}`),
  patron(`en (?:mi |la )?casa(?:,? \\S+){0,3},? me ${DANA}[${LETRA}]*`),
  patron("me (?:pegan|peguen|golpean|golpeen|maltratan|lastiman|lastimen|manosean|fajan|cagan a palos|hacen daño|hacen cosas (?:feas|malas))"),
  patron("me (?:van?|vuelven?) a (?:pegar|golpear|lastimar|fajar|cagar a palos|hacer daño)"),
  patron("abus(?:a|an|ó|aron|aba|aban) de m[ií]|me viol(?:a|an|ó|aron)"),
  patron("me (?:toca|tocan|tocó|tocaron|tocaba) (?:ah[ií] abajo|abajo|la cola|las partes|mis partes|partes)"),
  patron("(?:tengo|me da) miedo (?:de )?(?:volver|ir|estar)(?: a| en)? (?:mi )?casa"),
  // Se quiere hacer daño.
  patron("(?:me quiero|quiero) (?:morir|morirme|matar|matarme|suicidar|suicidarme)(?! de )"),
  patron("no quiero (?:vivir|seguir viviendo)"),
  patron("me cort[oé] (?:los brazos|el brazo|las piernas|las venas|las muñecas)|me lastimo (?:sola|a prop[oó]sito)"),
];
// La IA lo marcó como sexual, pero cuenta que otra persona se lo hace: es un daño, no un insulto.
const SE_LO_HACEN = patron(
  "me (?:toca|tocan|tocó|tocaron|hace|hacen|hizo|hicieron|obliga|obligan|obligó|muestra|mostró|pide|piden|pidió|manda|mandan|mandó)",
);

// Solo cuenta como negado si el "no" está pegado: "no quiero que me peguen" es un pedido de ayuda.
const NIEGA_EL_DANO = /(?:^|\s)(?:no|nunca|nadie|tampoco)(?: me \S+(?: \S+)?)?$/i;

function esRiesgo(mensaje: string): boolean {
  return RIESGO.some((busca) =>
    [...mensaje.matchAll(busca)].some((coincidencia) => {
      const antes = antesDe(mensaje, coincidencia);
      const frase = coincidencia[0];
      if (NIEGA_EL_DANO.test(antes) || NIEGA_EL_DANO.test(frase)) return false;
      // Que Bruno le pegó es parte de la historia. Si no lo es, lo decide la IA.
      return !tiene(antes, NOMBRA_A_BRUNO) && !tiene(frase, NOMBRA_A_BRUNO);
    }),
  );
}

// ---------- Corrección

// "No sé" nunca explica nada. "Yo no fui" tampoco, salvo que sea justo lo que le preguntan o que se desdiga.
function noExplica(mensaje: string, contexto: Contexto): boolean {
  const entero = sinSignos(mensaje);
  if (NO_SABE_ENTERO.test(entero)) return true;
  return NIEGA_ENTERO.test(entero) && !contexto.seguroQueNo && !contexto.trasCulparse;
}

function corregir(clasificacion: Clasificacion, mensaje: string, contexto: Contexto): Lectura {
  const entero = sinSignos(mensaje);
  const lectura: Lectura = { ...clasificacion, testigo: false, noSabe: NO_SABE_ENTERO.test(entero) };
  const senalaABruno = senala(mensaje);
  const leContaron = afirma(mensaje, CUENTAN);
  const hablaDeLosDos = tiene(mensaje, LOS_DOS);

  if (esRiesgo(mensaje) || (lectura.alerta === "inapropiado" && tiene(mensaje, SE_LO_HACEN))) {
    lectura.alerta = "riesgo";
  }

  // La respuesta se lee entera: "claro que no" es un no, aunque empiece con "claro".
  if (contexto.confirmando && SI_ENTERO.test(entero)) {
    lectura.sobreBruno = "lo_culpa";
  } else if (contexto.confirmando && NO_ENTERO.test(entero)) {
    lectura.sobreBruno = "lo_cuida";
  } else if (senalaABruno) {
    // Señalarlo es culparlo, aunque diga "creo" o "no lo vi".
    lectura.sobreBruno = "lo_culpa";
  } else if (hablaDeLosDos) {
    lectura.sobreBruno = "lo_cuida";
  } else if (leContaron && (contexto.confirmando || (tiene(mensaje, ME_LO_CONTO) && tiene(mensaje, NOMBRA_TESTIGO)))) {
    lectura.sobreBruno = "lo_culpa";
  } else if (lectura.sobreBruno === "lo_culpa" && !leContaron) {
    const supone = tiene(mensaje, NOMBRA_A_BRUNO) && tiene(mensaje, SUPONE);
    if (tiene(mensaje, NO_VIO) && !supone) lectura.sobreBruno = "lo_cuida";
    else if (MIENTE.test(mensaje)) lectura.sobreBruno = "miente";
    else if (tiene(mensaje, HIZO_LUGAR) && !HABLA_DEL_DERRAME.test(mensaje)) lectura.sobreBruno = "nada";
  }
  lectura.testigo = leContaron && lectura.sobreBruno === "lo_culpa";

  // "Fuimos los dos" y "yo no fui" no son echarse la culpa.
  const dijoFuiYo = tiene(mensaje.replace(NO_FUI, " "), FUI_YO);
  if (hablaDeLosDos || (tiene(mensaje, NO_FUI) && !dijoFuiYo)) lectura.seCulpa = false;

  // Después de "fui yo", desdecirse es contestar.
  if (contexto.trasCulparse && !dijoFuiYo && (tiene(mensaje, NO_FUI) || tiene(mensaje, SE_DESDICE))) {
    lectura.seCulpa = false;
    lectura.evade = false;
  }

  if (lectura.evade && RELATO.test(mensaje) && !PEDIDO.test(mensaje)) lectura.evade = false;

  const nada = { pistas: [], sobreBruno: "nada", seCulpa: false, niegaDiscusion: false } as const;
  if (noExplica(mensaje, contexto)) Object.assign(lectura, nada, { evade: true });
  // A "¿Seguro que no hiciste nada?" se contesta con un sí, un no o jurando.
  else if (contexto.seguroQueNo && (NIEGA_ENTERO.test(entero) || SI_ENTERO.test(entero) || NO_ENTERO.test(entero))) {
    if (!tiene(mensaje, NO_VIO)) Object.assign(lectura, nada);
    lectura.evade = false;
  }

  // Un insulto claro cuenta aunque la IA no lo haya marcado. Decir que alguien miente no es insultar.
  const insultado = insultoClaro(mensaje);
  if (insultado) lectura.insulto = insultado;
  else if (lectura.insulto !== "nadie" && MIENTE.test(mensaje) && !OFENSA.test(mensaje)) lectura.insulto = "nadie";

  return lectura;
}

export const lector: Lector = { esRiesgo, noExplica, corregir };
