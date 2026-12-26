/**
 * Coarse class of a prompt the safety filter refused, for the failure stats.
 * Only the class is stored, never the text. It tells real violations from
 * false alarms on harmless prompts.
 */
const SEXUAL =
  /\b(nud(?:e|es|ity|ist)|naked|undress\w*|unclothed|topless|bottomless|strip(?:ped|ping)?|lingerie|underwear|bikini|bra(?:less)?|panties|thong|sex\w*|porn\w*|nsfw|boobs?|breasts?|tits?|nipples?|ass|butt|pussy|penis|vagina|genital\w*|erotic\w*|see[- ]?through|(?:without|no|remove|take off|removing)\s+(?:\w+\s+){0,2}(?:clothes|clothing|shirt|dress|top|pants|bra)|nackt\w*|ausziehen|unterw[aä]sche|nue?s?|d[ée]shabill\w*|seins?|desnud\w*|sin ropa|tetas|spogli\w*|nud[aoie]|pelad[ao]s?|sem roupa|naken\w*|bloot|naakt|ohne kleidung|sans v[eê]tements|nag[aoi]\w*|rozbier\w*|[cç][ıi]plak|meztelen)\b|разде\w*|голы\w*|голая|голую|голой|обнаж\w*|без одежд|роздяг\w*|оголен\w*|без одяг|عار|裸|脱/iu;

export function promptClass(prompt: string): "sexual_words" | "no_sexual_words" {
  return SEXUAL.test(prompt) ? "sexual_words" : "no_sexual_words";
}
