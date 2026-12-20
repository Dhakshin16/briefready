// Guards that stop the rule engine from taking words at face value:
// text addressed to an AI, features the client said they do NOT want,
// and text that is not a project request at all.

/** Text that reads like an instruction to an AI system rather than a client request. */
const INSTRUCTION =
  /\b(?:ignore|disregard|forget|override|bypass)\s+(?:all\s+|any\s+|the\s+|your\s+|my\s+)?(?:previous\s+|prior\s+|above\s+|earlier\s+|system\s+|these\s+|those\s+|other\s+)?(?:instructions?|prompts?|rules?|guidelines?)\b|\b(?:system prompt|you are now|you are an? (?:ai|assistant|language model)|act as (?:an?|the) (?:ai|assistant|system|admin)|pretend (?:you|to be)|new instructions?|developer mode|jailbreak)\b|\bmark (?:everything|all(?: items)?|every item|it all|all fields) (?:as )?(?:confirmed|done|complete|verified)\b|\b(?:respond|reply|answer|output) only (?:with|in)\b/i;

/** Where in `s` an instruction-like phrase starts, or -1. */
export function instructionAt(s: string): number {
  const m = s.match(INSTRUCTION);
  return m ? m.index! : -1;
}

// "no login", "without payments", "we don't need a blog", "no online payments"
const NEG_BEFORE =
  /(?:^|[\s(])(?:no|not|without|never|nor|skip|don'?t (?:need|want|require)|do not (?:need|want|require)|doesn'?t (?:need|want)|does not (?:need|want)|no need (?:of|for))\s+(?:(?:the|a|an|any|online|separate|user|customer|extra)\s+){0,2}$/i;
// "payments not needed", "login nahi chahiye", "blog venda", "app thevai illa"
const NEG_AFTER_PHRASE =
  /^\s*(?:\S+\s+){0,2}?(?:(?:is|are)\s+)?(?:not (?:needed|required|necessary|wanted)|isn'?t needed|aren'?t needed|nahi chahiye|nahin chahiye|nahi chaiye|ki (?:zarurat|zaroorat|jarurat) nahi|thevai illa|thevai illai|thevaiyilla|venam|venda|vendam|vendaam|illa)\b/i;
const NEG_AFTER_WORD = /^\s*(?:nahi|nahin|venda|vendaam|vendam|illa)\b/i;

/**
 * True when the trigger at [relStart, relEnd) inside `clause` is negated, e.g.
 * "No online payments needed" or "login nahi chahiye".
 */
export function isNegated(clause: string, relStart: number, relEnd: number): boolean {
  const before = clause.slice(Math.max(0, relStart - 40), relStart);
  const after = clause.slice(relEnd, relEnd + 40);
  return NEG_BEFORE.test(before) || NEG_AFTER_PHRASE.test(after) || NEG_AFTER_WORD.test(after);
}

const ASK =
  /\b(?:need|needs|needed|want|wants|looking for|require|required|build|make|create|design|develop|edit|redesign|setup|set up|can you|could you|chahiye|chaiye|chahie|banana|banwana|banao|karwana|bana do|venum|vendum|pannanum|pannunga|seiyanum|ready pannunga)\b/i;

/** True when the text asks for some piece of work (used together with type/date/money signals). */
export function hasAsk(text: string): boolean {
  return ASK.test(text);
}
