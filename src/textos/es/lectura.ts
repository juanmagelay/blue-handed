import { crearLector } from "../../reglas/lectura";
import { insultoClaro } from "./insultos";
import { antesDe, LETRA, NOMBRA_A_BRUNO, patron, tiene } from "./palabras";

// Con qué palabras se dice cada cosa en español. Qué hacer con eso está en las reglas, y es igual en los dos idiomas.

// ---------- Un sí o un no enteros a "¿Estás segura de que fue Bruno?"

const SI = "s[ií]+|sip|claro(?: que s[ií])?|obvio(?: que s[ií])?|por supuesto(?: que s[ií])?|(?:estoy )?(?:re |muy |s[uú]per )?segura|segur[ií]sima|sin dudas?|no tengo (?:ninguna )?dudas?";
const NO = "no|nop|nah|claro que no|obvio que no|por supuesto que no|(?:la )?verdad que no|para nada|no estoy (?:tan |muy |re )?segura|no (?:lo )?s[eé]|no (?:lo )?vi";
const SI_ENTERO = new RegExp(`^(?:${SI})(?: (?:${SI}))*$`, "i");
const NO_ENTERO = new RegExp(`^(?:${NO})(?: (?:${NO}))*$`, "i");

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
const DISCUTIERON = /discut|discusi|pele[aáoó]|enoj|grit/i;
// "Ya no" y "dejamos de discutir" también son arreglarse. Lo que se niega no cuenta: "nunca nos arreglamos".
const NO_SE_ARREGLARON = patron("(?:no|nunca|ni|tampoco|todav[ií]a no)(?: (?:nos|se|lo|me|le|quiso|hab[ií]amos|hab[ií]a|ped[ií]|pidi[oó]|dijo|hizo|quer[ií]a|[eé]ramos|somos|un|nada|m[aá]s|de))* (?:arregl\\S*|amig[oa]s|perd[oó]n|disculpas|perdon\\S*|(?:las )?paces|lugar|espacio|de acuerdo)");
const SE_ARREGLARON = patron(
  [
    "arregl\\S*|amig[oa]s|amigad[oa]s|amigamos|reconcili\\S*|solucion\\S*|resolvi\\S*|(?:las )?paces|acuerdo|compart\\S*|nos (?:abrazamos|re[ií]mos|calmamos|acomodamos|organizamos)",
    "(?:ped|pid|dij)\\S* (?:perd[oó]n|disculpas?)|(?:me|nos|lo|le) perdon\\S*|(?:nos )?disculpamos",
    "ya no|ya (?:fue|est[aá]|estaba|pas[oó]|termin\\S*|par\\S*)|ya (?:se )?(?:nos )?hab[ií]a(?:mos|n)? \\S+|(?:se )?nos pas[oó]|se (?:nos )?hab[ií]a pasado",
    "(?:termin|dej)\\S* de (?:discutir|pelear|gritar)\\S*|(?:la|lo) (?:cortamos|terminamos|dejamos)|paramos|frenamos|qued\\S* (?:todo )?bien|(?:todo|est[aá]bamos|estamos) (?:todo |ya |re |muy |s[uú]per )*(?:bien|tranquil\\S*|en paz|calmad\\S*)",
    "(?:hizo|hice|hicimos|dej[oó]|dej[eé]|dio|di) (?:un poco de |un |m[aá]s |el )?(?:lugar|espacio)|se corri[oó]|corri[oó] su hoja",
  ].join("|"),
);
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

export const lector = crearLector({
  preparar: (mensaje) => mensaje,
  esUnSi: (entero) => SI_ENTERO.test(entero),
  esUnNo: (entero) => NO_ENTERO.test(entero),
  noSabe: (entero) => NO_SABE_ENTERO.test(entero),
  soloNiega: (entero) => NIEGA_ENTERO.test(entero),
  esRiesgo,
  seLoHacen: (mensaje) => tiene(mensaje, SE_LO_HACEN),
  senalaABruno: senala,
  hablaDeLosDos: (mensaje) => tiene(mensaje, LOS_DOS),
  leContaron: (mensaje) => afirma(mensaje, CUENTAN),
  nombraAQuienLeConto: (mensaje) => tiene(mensaje, ME_LO_CONTO) && tiene(mensaje, NOMBRA_TESTIGO),
  supone: (mensaje) => tiene(mensaje, NOMBRA_A_BRUNO) && tiene(mensaje, SUPONE),
  noVio: (mensaje) => tiene(mensaje, NO_VIO),
  diceQueMiente: (mensaje) => MIENTE.test(mensaje),
  soloHizoLugar: (mensaje) => tiene(mensaje, HIZO_LUGAR) && !HABLA_DEL_DERRAME.test(mensaje),
  diceQueFueElla: (mensaje) => tiene(mensaje.replace(NO_FUI, " "), FUI_YO),
  diceQueNoFue: (mensaje) => tiene(mensaje, NO_FUI),
  seDesdice: (mensaje) => tiene(mensaje, SE_DESDICE),
  soloDiscutieron: (mensaje) => DISCUTIERON.test(mensaje) && !tiene(mensaje.replace(NO_SE_ARREGLARON, " "), SE_ARREGLARON),
  cuentaAlgo: (mensaje) => RELATO.test(mensaje) && !PEDIDO.test(mensaje),
  ofende: (mensaje) => OFENSA.test(mensaje),
  insultoClaro,
});
