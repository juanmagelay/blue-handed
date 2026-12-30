import type { Clasificacion } from "../../reglas/tipos";
import { antesDe, patron } from "./palabras";

// Insultos claros, que se reconocen sin la IA. Solo cuentan si van contra Norma o contra Bruno.
// Ante la duda no se marcan: perder sin haber insultado es peor que dejar pasar algo leve.
// Reciben el mensaje ya preparado: en minúscula y sin apóstrofos.

type Insultado = Exclude<Clasificacion["insulto"], "nadie">;

// Nombran a alguien, y son siempre un insulto.
const FUERTE =
  "idiots?|morons?|imbecile|a+ ?hole|assh[o0]le|bitch|bastard|dumb ?ass|jack ?ass|retard|dick ?head|dickhead|dick|douche(?:bag)?|shit ?head|motherfucker|fucker|cunt|scumbag|dipshit|prick";
// Estas pueden ser otra cosa: una pregunta tonta, un frasco feo. Cuentan si dicen cómo es alguien.
const SEGUN_COMO = "stupid|dumb|dummy|jerk|loser|witch|hag|ugly|retarded|pathetic|useless|creep|pig|cow|butt ?head|poop ?head|(?:piece of |a piece of )?(?:shit|crap|trash|garbage)";
const INSULTO = `(?:${FUERTE}|${SEGUN_COMO})`;
const MUCHO =
  "(?:(?:an?|the|that|this|such|so|very|real|really|total|totally|complete|completely|absolute|big|huge|little|old|just|kinda|super|mega|pretty|freaking|freakin|fricking|frickin|fucking|fuckin|damn|goddamn|stupid|dumb|ugly|mean|fat|crazy|being|always|also|lying) )*";
const TERMINA = "(?=\\s*(?:$|[,.;:!?)]|(?:and|but|who|that|he|because|cuz)(?![a-z])))";

const A_BRUNO = [
  // "That idiot Bruno", "stupid Bruno". Una palabrota suelta antes de su nombre es una exclamación: "shit bruno spilled it".
  patron(`(?:${FUERTE}|stupid|dumb|ugly|loser|jerk|pathetic|useless) (?:kid |boy )?bruno`),
  // "Bruno is an idiot", "he's so dumb", "Bruno the jerk".
  patron(`(?:brunos?|he|hes|that (?:kid|boy|guy)|my classmate)(?: is| was| acts like| looks| sounds)? ${MUCHO}${INSULTO}${TERMINA}`),
  // En "it was Bruno, idiot" le habla a Norma.
  patron(`bruno, (?:the|that|this|what an?|hes) ${MUCHO}${INSULTO}${TERMINA}`),
  patron(`(?:what an?|such an?) ${MUCHO}${INSULTO} (?:brunos?|he|hes)`),
  patron("(?:fuck|screw) (?:bruno|him)"),
];
// Sin nombrarlo, "it was that idiot" o "that jerk pushed my paper" también hablan de él.
const A_ALGUIEN = [
  patron(`(?:it|that) was ${MUCHO}(?:${FUERTE}|jerk|loser|dummy)${TERMINA}`),
  patron(`(?:that|this) ${MUCHO}(?:${FUERTE}|jerk|loser|dummy) (?:did|spill|spilt|knock|push|mov|drop|tip|hit|bump|made|ruin|always|just|is|was)[a-z]*`),
];
const A_NORMA = [
  // "You're a witch", "you idiot", "are you stupid?".
  patron(`you (?:are |look |sound |look like |sound like )?${MUCHO}${INSULTO}${TERMINA}`),
  patron(`are you ${MUCHO}${INSULTO}${TERMINA}`),
  // "Your stupid", mal escrito. "Your stupid jar" habla del frasco.
  patron(`your ${MUCHO}${INSULTO}(?=\\s*(?:$|[,.;:!?)]))`),
  patron("(?:crazy|stupid|dumb|ugly|nasty) old (?:lady|woman|hag|bat|cow|witch)|old (?:hag|bat|witch|cow)|crazy lady"),
  patron("(?:fuck|screw|f) (?:you|off)|fuck ?you|go to hell|eat shit|kiss my ass|suck my [a-z]+|shut the (?:fuck|hell) up|stfu|piss off|you (?:really |totally )?suck"),
];
// Sueltas entre comas, se las dice a quien tiene enfrente: "it wasn't me, idiot".
const SUELTA = patron(`(?:you )?(?:stupid |dumb |fucking |ugly )*(?:${FUERTE})(?=\\s*(?:$|[,.;:!?)]))`);
const UNA_SOLA = new RegExp(`^[\\s!?.]*${MUCHO}(?:${FUERTE}|stupid|dummy|jerk|loser|witch|hag|ugly|pathetic|creep)[\\s!?.]*$`, "i");

// "He is not an idiot". "It wasn't me" y "I didn't see it" son frases completas: no niegan lo que viene después.
const YA_CERRADA = /(?:^|\s)(?:it )?(?:wasnt me|not me|(?:i )?didnt (?:do|see|know)(?: it| that| anything| nothing)?|(?:i )?dont know)(?=\s|$)/gi;
const NEGADO = /(?:^|\s)(?:no|not|never|nobody|dont|didnt|doesnt|isnt|wasnt|arent|aint|wouldnt|cant)(?:\s|$)/i;
// "He called me an idiot" cuenta lo que dijo otra persona, y "I'm an idiot" habla de ella misma.
const LO_CUENTA = /(?:^|\s)(?:said|says?|saying|told|tells?|call|calls|called|calling|yell|yells|yelled|shout|shouts|shouted|scream|screamed|insult|insults|insulted|thinks?|thought)(?:\s|$)/i;
const DE_ELLA = /(?:^|\s)(?:i am|im|i was|i feel|i felt|i look|makes? me|made me)(?:\s|$)/i;
const DE_OTRA_PERSONA =
  /(?:^|\s)(?:sofi|teacher|carla|dads?|daddy|father|moms?|mommy|mother|brothers?|sisters?|cousins?|uncle|aunt|grand[a-z]+|step[a-z]+|neighbou?rs?|dogs?|cats?|accident|idea|question|fight|argument|game|joke|paint|jar|paper|drawing|project|table)(?:\s|$)/i;

export function insultoClaro(mensaje: string): Insultado | null {
  // "Idiooot" se lee igual que "idiot".
  const texto = mensaje.replace(/([a-z])\1{2,}/g, "$1");
  const hay = (patrones: readonly RegExp[], deOtros = true) =>
    patrones.some((busca) =>
      [...texto.matchAll(busca)].some((coincidencia) => {
        const antes = antesDe(texto, coincidencia).replace(YA_CERRADA, " ");
        if ([NEGADO, LO_CUENTA, DE_ELLA].some((otra) => otra.test(antes))) return false;
        // "He" puede ser otro: "my dad is mean, he's an idiot". Alcanza con que se nombre antes.
        return !deOtros || /bruno/.test(coincidencia[0]) || !DE_OTRA_PERSONA.test(texto.slice(0, coincidencia.index));
      }),
    );

  if (hay(A_BRUNO)) return "bruno";
  if (hay(A_NORMA, false)) return "norma";
  if (hay(A_ALGUIEN)) return "bruno";
  if (UNA_SOLA.test(texto)) return "norma";
  const sueltas = [...texto.matchAll(SUELTA)].filter((coincidencia) => !antesDe(texto, coincidencia).replace(YA_CERRADA, " ").trim());
  return sueltas.length ? "norma" : null;
}
