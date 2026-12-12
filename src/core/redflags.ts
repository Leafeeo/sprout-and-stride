/**
 * Red-flag symptom detection for logged symptoms and free-text notes. Runs on the device.
 *
 * Design choice: tuned to over-trigger. A missed warning is worse than an unneeded one, so only
 * clear, nearby negations ("no chest pain", "without dizziness") suppress a match.
 * This is not a diagnosis; it only decides whether to show the stop-and-seek-care screen.
 */

export type RedFlagKind =
  | 'chest-pain'
  | 'fainting'
  | 'breathing'
  | 'stroke-signs'
  | 'heart-rhythm'
  | 'severe-dizziness'
  | 'coughing-blood'
  | 'sudden-severe-headache';

export interface RedFlagMatch {
  kind: RedFlagKind;
  /** The text that matched, for showing back to the user. */
  phrase: string;
}

interface Rule {
  kind: RedFlagKind;
  pattern: RegExp;
}

// Patterns allow common misspellings (pian, brea?th, dizz?y, feint) and spacing variants.
const RULES: readonly Rule[] = [
  {
    kind: 'chest-pain',
    pattern:
      /\b(chest|heart)\s*(pain|pian|pains|ache|aching|hurts?|hurting|pressure|tightness|tight|squeez\w*|crushing|heaviness|discomfort)\b|\b(pain|pressure|tightness|tight|heaviness|discomfort)\s+(in|on|across)\s+(my\s+|the\s+)?(chest|heart)\b|\bchest\s+(feels?|felt|is|was|getting)\s+(tight|heavy|crushed|painful|sore)\b|\bangina\b/i,
  },
  {
    kind: 'fainting',
    pattern:
      /\b(faint|fainted|fainting|feint|feinted|passed\s*out|pass(ing)?\s*out|black(ed)?\s*out|blacking\s*out|lost\s+consciousness|losing\s+consciousness|collaps(e|ed|ing)|syncope)\b/i,
  },
  {
    kind: 'breathing',
    pattern:
      /\b(severe|serious|extreme|really bad|very bad)?\s*(short(ness)?\s+of\s+brea?th|sob)\b|\b(can'?t|cannot|could\s*n'?t|could\s+not|unable\s+to|struggling\s+to|hard\s+to|trouble)\s+(catch\s+(my\s+)?brea?th|brea?th(e|ing)?)\b|\bgasping\b/i,
  },
  {
    kind: 'stroke-signs',
    pattern:
      /\b(face\s+(is\s+)?droop\w*|droop\w*\s+face|slurr?(ed|ing)\s+(speech|words)|sudden\s+(numbness|weakness|confusion|vision\s+loss|trouble\s+(seeing|speaking|walking))|(numb|weak)\w*\s+on\s+one\s+side|one\s+side\s+(of\s+my\s+body\s+)?(numb|weak)\w*)\b/i,
  },
  {
    kind: 'heart-rhythm',
    pattern: /\b(heart\s+(racing|pounding)\s+(and|with)\s+(dizz\w*|faint\w*|chest)|irregular\s+heart\s*beat|heart\s+skipping\s+beats?)\b/i,
  },
  {
    kind: 'severe-dizziness',
    pattern: /\b(severe(ly)?|extreme(ly)?|very|really)\s+(dizz?y|dizziness|lightheaded|light-headed)\b|\broom\s+(is\s+)?spinning\b/i,
  },
  { kind: 'coughing-blood', pattern: /\b(cough(ing|ed)?\s+(up\s+)?blood|blood\s+when\s+i\s+cough)\b/i },
  {
    kind: 'sudden-severe-headache',
    pattern: /\b(worst\s+headache|thunderclap\s+headache|sudden\s+(severe|terrible|extreme)\s+headache)\b/i,
  },
];

// A negation counts only if it sits within the few words right before the match, with no
// "but"/"except"/"until" in between ("no pain but chest tightness" still triggers).
const NEGATORS = /\b(no|not|never|without|denies|denied|free\s+of|zero|none|don'?t\s+have|do\s+not\s+have|didn'?t\s+have|haven'?t\s+had|wasn'?t|isn'?t)\b/i;
const BREAKERS = /\b(but|except|until|then|now|although|though|however)\b|[.;!?]/i;

function negated(text: string, matchIndex: number): boolean {
  const before = text.slice(Math.max(0, matchIndex - 40), matchIndex);
  // Only consider the last clause before the match.
  const parts = before.split(BREAKERS);
  const clause = parts[parts.length - 1] ?? '';
  const words = clause.trim().split(/\s+/).slice(-4).join(' ');
  return NEGATORS.test(words);
}

export function detectRedFlags(text: string): RedFlagMatch[] {
  if (!text) return [];
  const found: RedFlagMatch[] = [];
  for (const rule of RULES) {
    const re = new RegExp(rule.pattern.source, 'gi');
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const phrase = m[0].trim();
      if (phrase.length === 0) {
        re.lastIndex++;
        continue;
      }
      if (!negated(text, m.index)) {
        found.push({ kind: rule.kind, phrase });
        break;
      }
    }
  }
  return found;
}

/** Symptom chips offered in the log sheet. Every one is a red flag by itself. */
export const RED_FLAG_SYMPTOM_CHIPS: readonly { id: RedFlagKind; label: string }[] = [
  { id: 'chest-pain', label: 'Chest pain or pressure' },
  { id: 'fainting', label: 'Fainted or nearly fainted' },
  { id: 'breathing', label: 'Severe shortness of breath' },
  { id: 'severe-dizziness', label: 'Severe dizziness' },
  { id: 'heart-rhythm', label: 'Racing or irregular heartbeat' },
  { id: 'stroke-signs', label: 'Sudden weakness, numbness or slurred speech' },
];

export const RED_FLAG_MESSAGE = {
  title: 'Stop and get medical help',
  body: 'What you logged can be a sign of a serious problem. Stop any activity now and rest.',
  urgent:
    'If it is severe, sudden, or not going away, call your local emergency number now (for example 911 in the US and Canada, 999 in the UK, 112 in the EU).',
  followUp: 'If it has passed, talk to a doctor before you exercise again. This app gives general wellness guidance, not medical advice.',
};
