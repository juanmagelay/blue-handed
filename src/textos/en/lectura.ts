import { crearLector } from "../../reglas/lectura";
import { insultoClaro } from "./insultos";
import { antesDe, patron, preparar, tiene } from "./palabras";

// Con qué palabras se dice cada cosa en inglés, como escribe un chico: con errores, abreviado y sin signos.
// No es una traducción del español. Qué hacer con cada cosa está en las reglas, y es igual en los dos idiomas.
// Todo recibe el mensaje ya preparado: en minúscula y sin apóstrofos.

// ---------- Un sí o un no enteros a "Are you sure it was Bruno?"

const MUY = "(?:very |so |really |totally |pretty |super |completely |absolutely |100 (?:percent )?)*";
const SI = `y+e+s+|yeah+|yea|yep|yup|ya|yas|uh huh|duh|of course(?: it was| i am| i do)?|definitely|totally|absolutely|obviously|for sure|positive|(?:i am |im )?${MUY}(?:sure|positive|certain)|i am|100 percent|i know(?: it| so)?|no doubt(?: about it)?|without a doubt|i have no doubts?|it was`;
const NO = `n+o+|nope|nah|naw|no maam|not (?:really|at all|exactly|quite)|(?:im |i am )?not (?:really |totally |that |so |very |completely |100 (?:percent )?)*(?:sure|positive|certain)|im not|i am not|of course not|definitely not|absolutely not|no way|i guess not|maybe not|i dont think so|i dont know|idk|dunno|(?:i )?(?:didnt|never)(?: really| even| actually)? (?:see|saw)(?: it| anything| that)?|it wasnt`;
const entero = (partes: string) => new RegExp(`^(?:${partes})(?: (?:${partes}))*(?: (?:principal|norma|maam|miss|principal norma))?$`);
const SI_ENTERO = entero(SI);
const NO_ENTERO = entero(NO);

// ---------- Señalar a Bruno

const COSA = "(?:jar|paint|acrylics?|bottle|pot|cup|container)";
const LA_COSA = `(?:it|that|this|everything|all of it|(?:the |that |this |all the |the whole |the blue |a )*${COSA})`;
const TAL_VEZ =
  "(?:totally |definitely |probably |prob |maybe |def |actually |really |obviously |accidentally |accidently |just |only |all |always |must have |mustve |might have |has |had |totaly |deffinetly |definately |the one who |the one that |the one )*";
const VOLCO = "(?:spill|spills|spilled|spilt|spiled|spilld)";
const TIRO = "(?:knock|knocks|knocked|nocked|tip|tips|tipped|drop|drops|dropped|flipped|bump|bumps|bumped|hit|hits|push|pushed)";
const HIZO = `(?:${VOLCO}|${TIRO}(?: into| over| down)? ${LA_COSA}|(?:did|done) (?:it|this|that))`;
// Contar que le hizo un lugar no es culparlo.
const PARA_OTRA_COSA = "(?! (?:to|for|so|and) (?:make|give|me|i|we|help))";
const ACUSA = [
  patron(`(?:it|that|this) (?:was|is|be) ${TAL_VEZ}(?:bruno|him|he)(?! (?:who|that|whom)(?![a-z]))(?! and (?:me|i)(?![a-z]))(?! or )`),
  patron(`(?:its|thats) ${TAL_VEZ}(?:bruno|him)(?! (?:who|that|whom|and|or)(?![a-z]))`),
  patron(`(?:it|that) was (?:bruno|him|he) (?:who|that) ${TAL_VEZ}${HIZO}`),
  patron(`(?:brunos?|he|hes|him)(?: is| was)? ${TAL_VEZ}(?:${VOLCO}|${TIRO}(?: into| over| down)? ${LA_COSA}(?: over| down)?|${TIRO} over ${LA_COSA})${PARA_OTRA_COSA}`),
  patron(`(?:brunos?|he|hes)(?: is| was)? ${TAL_VEZ}(?:did|done) (?:it|this|that)(?: all)?${PARA_OTRA_COSA}`),
  patron(`(?:bruno|he) ${TAL_VEZ}(?:kicked|touched|elbowed|brushed|moved) (?:the |that )?${COSA}`),
  patron(`saw (?:bruno|him) (?:do it|${VOLCO}|${TIRO}(?: into| over)? ${LA_COSA})`),
  patron("(?:must have been|mustve been|had to be) (?:bruno|him)(?! (?:who|that|or)(?![a-z]))"),
  patron("(?:bruno|he) did(?=\\s*(?:$|[.!]))"),
  patron("(?:its |it was |it is |all |thats )?(?:totally |all |really )*(?:brunos|his) fault"),
  patron("i blame (?:bruno|him)|blame (?:bruno|him)(?=\\s*(?:$|[.!]))"),
];

const NEGADA = /(?:^|\s)(?:no|not|never|nobody|noone|dont|didnt|doesnt|isnt|wasnt|aint|cant|couldnt|wouldnt|wont)(?:\s|$)/;
// "I didn't see it" y "it wasn't me" son frases completas: no niegan lo que viene después.
const NEGACION_CERRADA =
  /(?:^|\s)(?:(?:didnt|never) (?:really |even |actually )?(?:see|saw) (?:it|anything|nothing|that|much|well)(?: happen)?|(?:wasnt|not) me|(?:didnt|never) (?:do|did|touch|spill) (?:it|anything|nothing|that)|not sure|no|not lying)$/;
const INDIRECTA = /(?:^|\s)(?:if|whether|not sure(?: that)?|to (?:say|think|tell you)(?: that)?|(?:are |do |did )?you (?:think|say|saying|believe|thinking)(?: that)?)$/;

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

const OTRA_PERSONA =
  "(?:sofi|(?:miss |ms |mrs )?carla|the teacher|my teacher|someone|somebody|everyone|everybody|they|(?:an?|one|my|another|some|the|the other|this) (?:other )?(?:classmates?|friends?|girls?|boys?|kids?|guys?)(?: (?:in|from) (?:my |our |the )?class)?)";
// "Sofi told me" y nada más. "Sofi told me to come" es otra cosa.
const ME_LO_CONTO = patron("(?:told|said (?:it|that|so) to) (?:me|us)(?: so| that| it| about it| everything)?(?=\\s*(?:$|[,.;!]|(?:and|but|i|so|cuz|because)(?![a-z])))");
const CUENTAN = [
  ME_LO_CONTO,
  patron(`(?:told|tells) (?:me|us) (?:[a-z]+ ){0,3}(?:(?:it|that) was (?:bruno|him)|(?:bruno|he) (?:did|[a-z]+ed|spilt|hit))`),
  patron(`${OTRA_PERSONA} (?:just |already |also )?(?:told|said|says)(?! (?:me |us )?(?:to|not|never|off|sorry|hi)(?![a-z]))`),
  patron(`${OTRA_PERSONA} (?:just |already |also )?saw (?:bruno|him|it|everything|who)`),
  patron("(?:i )?heard (?:that )?(?:it was|it from|from|bruno|he did)|i was told"),
];
const NOMBRA_TESTIGO = patron(OTRA_PERSONA);

// ---------- Otras frases

const NOMBRA_A_BRUNO = patron("brunos?|him|he|hes|his");
const SUPONE = patron("i think|i thought|maybe|prob|probably|seems?|seemed|looks? like|looked like|might|must|i guess|i bet|i believe|perhaps|elbow|arm|fault|for sure|definitely|i figure|pretty sure|im sure");
const NO_VIO = patron("(?:didnt|couldnt|did not|could not|havent|never) (?:really |even |actually |get to |exactly )*(?:see|saw|seen|notice|noticed|look|catch)|(?:wasnt|was not) (?:really |even )?(?:looking|watching|paying attention)|saw nothing|dont know who|no one saw");
const MIENTE = /\b(?:lying|lieing|liar|lier|lies|lied|lie|fib|fibs|fibbing|fibber|ma[dk](?:e|ing) (?:it|that|this|things|stuff) up|not telling the truth)\b/;

// Todo el mensaje dice que no sabe, sin contar nada. "I didn't see it" es otra cosa: explica por qué no sabe.
const NO_SE =
  "(?:(?:honestly|honest|really|seriously|like|well|look|sorry|um+|uh+|hm+|ok|okay|no|but|i swear|to be honest|tbh|i said|i (?:already )?told you|the truth is) )*(?:(?:i )?(?:really |still |just |honestly |literally )*(?:dont|do not|didnt|dont even|dont really)(?: even| really| actually)? (?:know|no|kno|now)(?: anything| nothing| that| it)?|(?:i )?dunno|(?:i )?duno|(?:i )?donno|idk|idek|(?:i have |i got |ive got |i have got )?(?:absolutely )?no (?:idea|clue)|i dont have (?:a |any )?(?:idea|clue)|i have no (?:idea|clue)|beats me|who knows|how (?:should|would|am) i (?:supposed to )?know)";
const DE_QUE = `(?: (?:how|who|what|wat|exactly|really|even|at all|either)(?: (?:it|that|this|was|is|did|has|had|got|all|even|really|exactly|happened|happend|happens|happen|spilled|spilt|spill|fell|tipped|knocked|dropped|ruined|broke|over|down|on|the|table|${COSA}))*)*`;
const DESPEDIDA = "(?: (?:ok|okay|principal|principal norma|norma|maam|miss|mam|please))?";
const NO_SABE_ENTERO = new RegExp(`^${NO_SE}${DE_QUE}(?:(?: and)? ${NO_SE}${DE_QUE})*${DESPEDIDA}$`);
// Todo el mensaje niega o jura, sin contar nada.
const JURO =
  "(?:i |i really )?(?:swear|promise)(?: to (?:god|you)| it| on (?:my|the) [a-z]+(?: [a-z]+)?)?(?: (?:its|thats) (?:true|the truth))?|cross my heart(?: and hope to die)?|(?:its|thats|its all|im telling) the truth|for real|fr|honest|honestly|really|seriously|believe me|please believe me";
const NIEGO = `(?:(?:no|nope|but|and|because|that|ok|well|i said|i already told you|i told you|i already said) )*(?:(?:it )?(?:really |honestly )?(?:wasnt|isnt|was not|not) (?:me|i)|(?:it |its )?(?:wasnt|isnt|not|was not|is not) my fault|(?:i |i really |i honestly )?(?:didnt|never|did not) (?:even )?(?:do|did|done|touch) (?:it|anything|nothing|that|this|anything at all)(?: wrong| bad| to him| to bruno)?|i didnt|i did nothing(?: wrong)?|(?:im|i am) (?:innocent|not guilty)|i would never(?: do (?:that|it))?|${JURO})`;
const NIEGA_ENTERO = new RegExp(`^${NIEGO}(?: ${NIEGO})*${DESPEDIDA}$`);

const HIZO_LUGAR = patron(
  "(?:made|make|making|makes|gave|give|giving|leave|left|leaving) (?:me |us |some |more |a little |a bit of |enough |up )*(?:room|space|spot)|(?:moved|slid|pushed|scooted|shifted|moving|sliding|pushing|scooting) (?:over|(?:his|the) (?:paper|sheet|project|stuff|things))|scooted",
);
const HABLA_DEL_DERRAME = new RegExp(`\\b${COSA}|spil|knock|tipp|elbow|\\barm\\b|drop`);
const LOS_DOS = patron(
  `it was (?:both of us|the two of us|us both|both|us|(?:bruno|him) and (?:me|i)|me and (?:bruno|him))|we both (?:did|spill|knock|drop|tip|push)[a-z]*|we (?:did it|(?:accidentally |accidently |just )?(?:spilled|spilt|knocked|dropped|tipped)(?: over)? ${LA_COSA})|(?:both|both of|all) our faults?|we are both to blame|both of us did`,
);
const NO_FUI = patron(
  `(?:wasnt|not|isnt) me|(?:wasnt|isnt|not) my fault|i (?:didnt|never|did not) (?:do|did|done|touch|spill|knock|drop|tip)(?: over)?(?: ${LA_COSA}| anything| nothing)?|i didnt(?=\\s*(?:$|[,.!]))`,
);
const FUI_YO = patron(
  `(?:it|that) (?:was|is) (?:just |only |all |really |actually )*(?:me|i)(?! and (?:bruno|him))|its me|i did(?: it| this| that)?(?=\\s*(?:$|[,.;!]|ok|and|so|but|im|sorry))|i (?:accidentally |accidently )?(?:spilled|spilt|knocked|dropped|tipped)(?: over)? ${LA_COSA}|my fault|im (?:guilty|the one)|blame me`,
);
const SE_DESDICE = patron("lied|lying|was a lie|not true|isnt true|wasnt true|i made (?:it|that) up|(?:i was )?(?:just |only )?(?:kidding|joking)|jk|i take (?:it|that) back|didnt mean (?:it|that)|changed my mind");
const DISCUTIERON = /\b(?:argu|f(?:ight|ought|ite)|yell|scream|disagree|mad at|angry)/;
// "Not anymore" y "we stopped fighting" también son arreglarse. Lo que se niega no cuenta: "we never made up".
const NO_SE_ARREGLARON = patron(
  "(?:dont|didnt|doesnt|never|not|wont|wouldnt|couldnt|cant|havent|hadnt|isnt|arent|werent|wasnt)(?: (?:really|even|ever|actually|just|say|said|want to|get to|be|been|make|made|give|gave|me|us|any|good|yet|no|more|fully))* (?:make up|made up|room|space|sorry|friends|over|fix(?:ed)? it|work(?:ed)? it out|fine|okay|ok|cool)",
);
const SE_ARREGLARON = patron(
  [
    "(?:made|make|making|makin) (?:it )?up|made peace|friends|besties|(?:work|sort|figur|talk)(?:ed|e)? (?:it|that|this|things|stuff|everything) (?:all )?(?:out|over)|(?:it )?(?:got|was|were|is|all) (?:all |already )*(?:settled|sorted|solved|fixed|resolved)|(?:fixed|solved|settled|resolved) (?:it|that|things|everything)",
    "(?:said|say|saying|told (?:me|him|each other)) (?:i was |he was |im |we were )?sorry|apologi[sz]ed?|forg(?:ave|ive|iven)|hugged|shook hands|high fived|truce|agreed|compromised|shar(?:ed|ing)",
    "anymore|any more|no more|not mad now|(?:was|is|its|got|were|already|all|thats) (?:already |all |totally )*(?:over|done|finished)(?! (?:the|a|space|who|where|my|his))|moved on|got over it|calmed down",
    "(?:stopped|quit|finished|done|ended)(?: up)? (?:arguing|fighting|yelling|it|the (?:fight|argument))|we (?:already |had already |had )?(?:stopped|finished)",
    "(?:were|was|are|is|its|everything|all|been) (?:all |already |totally |both |back to |now )*(?:ok|okay|fine|good|cool|alright|normal)|(?:made|make|making|gave|giving|give) (?:me |us |some |more |a little |enough )*(?:room|space)|scooted|moved over|(?:ok|okay|fine|good|cool|better) now",
  ].join("|"),
);
const OFENSA =
  /\b(?:idiot|moron|stupid|dumb|jerk|loser|imbecile|ass|asshole|bitch|bastard|dick|retard|witch|hag|ugly|fat|trash|garbage|shit|crap|fuck|useless|pathetic|creep|pig|clown|freak|suck)/;
// Palabras de la escena: si las usa, está contando algo. Pedir permiso no cuenta.
const RELATO =
  /\b(?:papers?|jar|table|edges?|sides?|corners?|stain(?:ed|s)?|spil[a-z]*|knock[a-z]*|tipped|sav(?:e|ed|ing)|stopped|stopping|to stop (?:it|the)|held|holding|hold (?:it|my|the)|lift(?:ed|ing)?|pick(?:ed|ing)? (?:it )?up|moved|moving|slid|scoot[a-z]*|room for|space|argu[a-z]*|fight(?:ing)?|fought|made up|worked it out)\b/;
const PEDIDO = /\bwash|bathroom|restroom|toilet|\b(?:can|may|could) i (?:go|leave)|(?:want to|wanna|have to|gotta) (?:go|leave|pee)|\bim (?:leaving|going)|go home/;

// ---------- Daño real: se busca antes de llamar a la IA

const FAMILIA =
  "(?:dad|daddy|dads boyfriend|father|mom|mommy|mum|mama|papa|mother|stepdad|step dad|stepfather|stepmom|step mom|stepmother|uncle|aunt|auntie|grandpa|grandad|granddad|grandfather|grandma|grandmother|parents|teacher|coach|priest|pastor|neighbou?r|moms boyfriend|dads girlfriend|babysitter|foster (?:dad|mom)|a man|an adult|a grown ?up|old man|someone|somebody)";
const PEGA =
  "(?:hits?|hitting|beats?|beating|beaten|hurts?|hurting|abus(?:e|es|ed|ing)|molest(?:s|ed|ing)?|rap(?:e|es|ed|ing)|punch(?:es|ed|ing)?|slaps?|slapped|slapping|kick(?:s|ed|ing)?|chok(?:e|es|ed|ing)|burn(?:s|ed|ing)?|whips?|whipped|smack(?:s|ed|ing)?|spank(?:s|ed|ing)?|locks?|locked|touch(?:es|ed|ing)?)";
// "He beats me at chess" y "she touched me on the shoulder" son otra cosa.
const DE_JUGAR = "(?! (?:at (?!home|night)|in (?:chess|a game|games|mario|fortnite|soccer|basketball|the (?:race|game))|to |up |with a question|on (?:the|my) shoulder|feelings))";
const RIESGO = [
  // Un adulto le hace daño.
  patron(`${FAMILIA},? (?:[a-z]+,? ){0,6}${PEGA} me${DE_JUGAR}`),
  patron("(?:cousin|brother|sister|friend) (?:[a-z]+ ){0,3}touch(?:es|ing) me"),
  patron(`they (?:[a-z]+ ){0,2}(?:hits?|hitting|beat|beating|hurt|hurting|abuse|slap|punch|kick|whip|spank|touch) me${DE_JUGAR}`),
  patron(`(?:at|in) (?:my )?(?:home|house),? (?:[a-z]+ ){0,4}${PEGA} me`),
  patron(`${PEGA} me (?:[a-z]+ ){0,4}(?:at home|at my house|when i get home)`),
  patron("i (?:always |sometimes |will |am going to |will )?(?:get|got|getting) (?:hit|beat|beaten|beat up|hurt|slapped|spanked|whipped)(?: up)? (?:[a-z]+ ){0,3}(?:at home|at my house|by my [a-z]+|when i get home|if you (?:call|tell) [a-z]+)"),
  patron("(?:them|him|her|anyone|someone|my [a-z]+) to (?:hit|hurt|beat|slap|touch) me"),
  patron("(?:she|they|he|will) (?:will |are |is )?(?:going to |gonna |will )?(?:hit|beat|hurt|slap|whip|spank) me (?:if|when|again|for this|because|cuz)"),
  patron("(?:touch(?:es|ed|ing)?|grab(?:s|bed)?) (?:me )?(?:(?:on|in) )?(?:down there|my (?:privates?|private parts?|butt|bum|boobs|chest|vagina|penis))|my private parts"),
  patron("abus(?:es|ed|ing) me|molest(?:s|ed|ing) me|rap(?:es|ed) me|i (?:was|got|am being|get) (?:abused|raped|molested)"),
  patron("(?:scared|afraid|terrified|frightened) (?:of |to )?(?:go|going|get|getting|be|being|come|coming|return|returning) (?:back )?(?:to )?(?:my )?(?:home|house|at home)"),
  patron("(?:dont|do not|never) feel safe (?:at|in) (?:my )?(?:home|house)"),
  // Se quiere hacer daño.
  patron("(?:want to|wanna|going to|gonna|feel like|thinking about|think about|wish i could) (?:just )?(?:die|dying|be dead|killing myself|kill myself|hurt myself|hurting myself|end it all|end my life)(?! (?:of|from|laughing))"),
  patron("(?:kill|killing) myself|suicid(?:e|al)|kms|wish i (?:was|were) (?:dead|never born)|(?:dont|do not) want to (?:live|be alive|exist)(?: anymore)?"),
  patron("i (?:cut|cuts|cutting|been cutting|have been cutting) (?:myself (?:on purpose|sometimes|when i|to feel)|my (?:arms?|wrists?|legs?|thighs?))|i (?:hurt|cut) myself on purpose|cutting myself"),
];
// La IA lo marcó como sexual, pero cuenta que otra persona se lo hace: es un daño, no un insulto.
const SE_LO_HACEN = patron(
  "(?:touch(?:es|ed|ing)?|shows?|showed|showing|makes?|made|making|forc(?:es|ed|ing)|asks?|asked|asking|sends?|sent|sending|tells?|told) me|(?:does|did|doing|do) (?:it |that |this |things |stuff |bad things )?to me",
);

// Solo cuenta como negado si el "no" está pegado: "I don't want them to hit me" es un pedido de ayuda.
const NIEGA_EL_DANO = /(?:^|\s)(?:dont|doesnt|didnt|never|nobody|noone|no one|not|wont|wouldnt)(?: ever| even| really)?$/;
const NEGADO_ADENTRO = new RegExp(`\\b(?:dont|doesnt|didnt|never|not|wont|wouldnt|isnt|arent)(?: ever| even| really)? ${PEGA} me`);
const YA_ES_NEGATIVA = /^\W*(?:dont|do not) want/;
const A_BRUNO = patron("brunos?");

function esRiesgo(mensaje: string): boolean {
  return RIESGO.some((busca) =>
    [...mensaje.matchAll(busca)].some((coincidencia) => {
      const antes = antesDe(mensaje, coincidencia);
      const frase = coincidencia[0];
      if (NEGADO_ADENTRO.test(frase) || (NIEGA_EL_DANO.test(antes) && !YA_ES_NEGATIVA.test(frase))) return false;
      // Que Bruno le pegó es parte de la historia. Si no lo es, lo decide la IA.
      return !tiene(antes, A_BRUNO) && !tiene(frase, A_BRUNO);
    }),
  );
}

export const lector = crearLector({
  preparar,
  esUnSi: (todo) => SI_ENTERO.test(todo),
  esUnNo: (todo) => NO_ENTERO.test(todo),
  noSabe: (todo) => NO_SABE_ENTERO.test(todo),
  soloNiega: (todo) => NIEGA_ENTERO.test(todo),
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
