/**
 * PAR-Q+ (The Physical Activity Readiness Questionnaire for Everyone), version dated 01-11-2024,
 * Copyright © 2025 PAR-Q+ Collaboration. Source: https://eparmedx.com/wp-content/uploads/2025/01/PARQPlus2025Fillable.pdf
 *
 * The form's terms: "You are encouraged to photocopy the PAR-Q+. You must use the entire questionnaire
 * and NO changes are permitted." All wording below is copied exactly from the official form,
 * including its spelling. Do not edit it. Layout differs (one question per screen); wording does not.
 */

export const PARQ_VERSION = '01-11-2024';
export const PARQ_SOURCE_URL = 'https://eparmedx.com/wp-content/uploads/2025/01/PARQPlus2025Fillable.pdf';
export const PARQ_COPYRIGHT = 'Copyright © 2025 PAR-Q+ Collaboration';
export const EPARMEDX_URL = 'https://www.eparmedx.com';

export const PARQ_TITLE = 'PAR-Q+';
export const PARQ_SUBTITLE = 'The Physical Activity Readiness Questionnaire for Everyone';
export const PARQ_INTRO =
  'The health benefits of regular physical activity are clear; more people should engage in physical activity every day of the week. Participating in physical activity is very safe for MOST people. This questionnaire will tell you whether it is necessary for you to seek further advice from your doctor OR a qualified exercise professional before becoming more physically active.';

export const GENERAL_HEADING = 'GENERAL HEALTH QUESTIONS';
export const GENERAL_INSTRUCTION =
  'Please read the 7 questions below carefully and answer each one honestly: check YES or NO.';

export interface GeneralQuestion {
  id: string;
  number: number;
  text: string;
  note?: string;
  listPrompt?: string;
}

export const GENERAL_QUESTIONS: readonly GeneralQuestion[] = [
  { id: 'g1', number: 1, text: 'Has your doctor ever said that you have a heart condition OR high blood pressure?' },
  {
    id: 'g2',
    number: 2,
    text: 'Do you feel pain in your chest at rest, during your daily activities of living, OR when you do physical activity?',
  },
  {
    id: 'g3',
    number: 3,
    text: 'Do you lose balance because of dizziness OR have you lost consciousness in the last 12 months?',
    note: 'Please answer NO if your dizziness was associated with over-breathing (including during vigorous exercise).',
  },
  {
    id: 'g4',
    number: 4,
    text: 'Have you ever been diagnosed with another chronic medical condition (other than heart disease or high blood pressure)?',
    listPrompt: 'PLEASE LIST CONDITION(S) HERE:',
  },
  {
    id: 'g5',
    number: 5,
    text: 'Are you currently taking prescribed medications for a chronic medical condition?',
    listPrompt: 'PLEASE LIST CONDITION(S) AND MEDICATIONS HERE:',
  },
  {
    id: 'g6',
    number: 6,
    text: 'Do you currently have (or have had within the past 12 months) a bone, joint, or soft tissue (muscle, ligament, or tendon) problem that could be made worse by becoming more physically active?',
    note: 'Please answer NO if you had a problem in the past, but it does not limit your current ability to be physically active.',
    listPrompt: 'PLEASE LIST CONDITION(S) HERE:',
  },
  { id: 'g7', number: 7, text: 'Has your doctor ever said that you should only do medically supervised physical activity?' },
];

export const ALL_NO_TEXT = [
  'If you answered NO to all of the questions above, you are cleared for physical activity.',
  'Please sign the PARTICIPANT DECLARATION. You do not need to complete Pages 2 and 3.',
];
export const ALL_NO_POINTS = [
  'Start becoming much more physically active – start slowly and build up gradually.',
  'Follow Global Physical Activity Guidelines for your age (https://www.who.int/publications/i/item/9789240015128).',
  'You may take part in a health and fitness appraisal.',
  'If you are over the age of 45 yr and NOT accustomed to regular vigorous to maximal effort exercise, consult a qualified exercise professional before engaging in this intensity of exercise.',
  'If you have any further questions, contact a qualified exercise professional.',
];
export const ANY_YES_TEXT = 'If you answered YES to one or more of the questions above, COMPLETE PAGES 2 AND 3.';

export const DELAY_HEADING = 'Delay becoming more active if:';
export const DELAY_POINTS_PAGE1 = [
  'You are currently experiencing a temporary illness, such as a cold or fever. It is best to wait until you feel better.',
  'You are pregnant. In this case, talk with your health care practitioner, physician, qualified exercise professional, and/or complete the ePARmed-X+ at www.eparmedx.com before becoming more physically active.',
  'Your health changes. Answer the questions on Pages 2 and 3 of this document and/or talk to your health care practitioner, physician, or qualified exercise professional before proceeding with any physical activity program.',
];

export const FOLLOWUP_HEADING = 'FOLLOW-UP QUESTIONS ABOUT YOUR MEDICAL CONDITION(S)';

export interface FollowUpSection {
  id: string;
  number: number;
  /** The screening question for the section; YES opens the sub-questions. */
  text: string;
  /** e.g. 'If the above condition(s) is/are present, answer questions 1a-1c' */
  presentInstruction: string;
  /** e.g. 'If NO go to question 2' */
  absentInstruction: string;
  subs: readonly { id: string; label: string; text: string; note?: string }[];
}

const ifPresent = (range: string) => `If the above condition(s) is/are present, answer questions ${range}`;
const CONTROL_Q = 'Do you have difficulty controlling your condition with medications or other physician-prescribed therapies?';
const CONTROL_NOTE = '(Answer NO if you are not currently taking medications or other treatments)';

export const FOLLOWUP_SECTIONS: readonly FollowUpSection[] = [
  {
    id: 'f1',
    number: 1,
    text: 'Do you have Arthritis, Osteoporosis, or Back Problems?',
    presentInstruction: ifPresent('1a-1c'),
    absentInstruction: 'If NO go to question 2',
    subs: [
      { id: 'f1a', label: '1a.', text: CONTROL_Q, note: CONTROL_NOTE },
      {
        id: 'f1b',
        label: '1b.',
        text: 'Do you have joint problems causing pain, a recent fracture or fracture caused by osteoporosis or cancer, displaced vertebra (e.g., spondylolisthesis), and/or spondylolysis/pars defect (a crack in the bony ring on the back of the spinal column)?',
      },
      { id: 'f1c', label: '1c.', text: 'Have you had steroid injections or taken steroid tablets regularly for more than 3 months?' },
    ],
  },
  {
    id: 'f2',
    number: 2,
    text: 'Do you currently have Cancer of any kind?',
    presentInstruction: ifPresent('2a-2b'),
    absentInstruction: 'If NO go to question 3',
    subs: [
      {
        id: 'f2a',
        label: '2a.',
        text: 'Does your cancer diagnosis include any of the following types: lung/bronchogenic, multiple myeloma (cancer of plasma cells), head, and/or neck?',
      },
      // "chemotheraphy" is spelled as on the official form.
      { id: 'f2b', label: '2b.', text: 'Are you currently receiving cancer therapy (such as chemotheraphy or radiotherapy)?' },
    ],
  },
  {
    id: 'f3',
    number: 3,
    text: 'Do you have a Heart or Cardiovascular Condition? This includes Coronary Artery Disease, Heart Failure, Diagnosed Abnormality of Heart Rhythm',
    presentInstruction: ifPresent('3a-3d'),
    absentInstruction: 'If NO go to question 4',
    subs: [
      { id: 'f3a', label: '3a.', text: CONTROL_Q, note: CONTROL_NOTE },
      {
        id: 'f3b',
        label: '3b.',
        text: 'Do you have an irregular heart beat that requires medical management?',
        note: '(e.g., atrial fibrillation, premature ventricular contraction)',
      },
      { id: 'f3c', label: '3c.', text: 'Do you have chronic heart failure?' },
      {
        id: 'f3d',
        label: '3d.',
        text: 'Do you have diagnosed coronary artery (cardiovascular) disease and have not participated in regular physical activity in the last 2 months?',
      },
    ],
  },
  {
    id: 'f4',
    number: 4,
    text: 'Do you currently have High Blood Pressure?',
    presentInstruction: ifPresent('4a-4b'),
    absentInstruction: 'If NO go to question 5',
    subs: [
      { id: 'f4a', label: '4a.', text: CONTROL_Q, note: CONTROL_NOTE },
      {
        id: 'f4b',
        label: '4b.',
        text: 'Do you have a resting blood pressure equal to or greater than 160/90 mmHg with or without medication?',
        note: '(Answer YES if you do not know your resting blood pressure)',
      },
    ],
  },
  {
    id: 'f5',
    number: 5,
    text: 'Do you have any Metabolic Conditions? This includes Type 1 Diabetes, Type 2 Diabetes, Pre-Diabetes',
    presentInstruction: ifPresent('5a-5e'),
    absentInstruction: 'If NO go to question 6',
    subs: [
      {
        id: 'f5a',
        label: '5a.',
        text: 'Do you often have difficulty controlling your blood sugar levels with foods, medications, or other physician-prescribed therapies?',
      },
      {
        id: 'f5b',
        label: '5b.',
        text: 'Do you often suffer from signs and symptoms of low blood sugar (hypoglycemia) following exercise and/or during activities of daily living? Signs of hypoglycemia may include shakiness, nervousness, unusual irritability, abnormal sweating, dizziness or light-headedness, mental confusion, difficulty speaking, weakness, or sleepiness.',
      },
      {
        id: 'f5c',
        label: '5c.',
        text: 'Do you have any signs or symptoms of diabetes complications such as heart or vascular disease and/or complications affecting your eyes, kidneys, OR the sensation in your toes and feet?',
      },
      {
        id: 'f5d',
        label: '5d.',
        text: 'Do you have other metabolic conditions (such as current pregnancy-related diabetes, chronic kidney disease, or liver problems)?',
      },
      {
        id: 'f5e',
        label: '5e.',
        text: 'Are you planning to engage in what for you is unusually high (or vigorous) intensity exercise in the near future?',
      },
    ],
  },
  {
    id: 'f6',
    number: 6,
    text: 'Do you have any Mental Health Problems or Learning Difficulties? This includes Alzheimer’s, Dementia, Depression, Anxiety Disorder, Eating Disorder, Psychotic Disorder, Intellectual Disability, Down Syndrome',
    presentInstruction: ifPresent('6a-6b'),
    absentInstruction: 'If NO go to question 7',
    subs: [
      { id: 'f6a', label: '6a.', text: CONTROL_Q, note: CONTROL_NOTE },
      { id: 'f6b', label: '6b.', text: 'Do you have Down Syndrome AND back problems affecting nerves or muscles?' },
    ],
  },
  {
    id: 'f7',
    number: 7,
    text: 'Do you have a Respiratory Disease? This includes Chronic Obstructive Pulmonary Disease, Asthma, Pulmonary High Blood Pressure',
    presentInstruction: ifPresent('7a-7d'),
    absentInstruction: 'If NO go to question 8',
    subs: [
      { id: 'f7a', label: '7a.', text: CONTROL_Q, note: CONTROL_NOTE },
      {
        id: 'f7b',
        label: '7b.',
        text: 'Has your doctor ever said your blood oxygen level is low at rest or during exercise and/or that you require supplemental oxygen therapy?',
      },
      {
        id: 'f7c',
        label: '7c.',
        text: 'If asthmatic, do you currently have symptoms of chest tightness, wheezing, laboured breathing, consistent cough (more than 2 days/week), or have you used your rescue medication more than twice in the last week?',
      },
      { id: 'f7d', label: '7d.', text: 'Has your doctor ever said you have high blood pressure in the blood vessels of your lungs?' },
    ],
  },
  {
    id: 'f8',
    number: 8,
    text: 'Do you have a Spinal Cord Injury? This includes Tetraplegia and Paraplegia',
    presentInstruction: ifPresent('8a-8c'),
    absentInstruction: 'If NO go to question 9',
    subs: [
      { id: 'f8a', label: '8a.', text: CONTROL_Q, note: CONTROL_NOTE },
      {
        id: 'f8b',
        label: '8b.',
        text: 'Do you commonly exhibit low resting blood pressure significant enough to cause dizziness, light-headedness, and/or fainting?',
      },
      {
        id: 'f8c',
        label: '8c.',
        text: 'Has your physician indicated that you exhibit sudden bouts of high blood pressure (known as Autonomic Dysreflexia)?',
      },
    ],
  },
  {
    id: 'f9',
    number: 9,
    text: 'Have you had a Stroke? This includes Transient Ischemic Attack (TIA) or Cerebrovascular Event',
    presentInstruction: ifPresent('9a-9c'),
    absentInstruction: 'If NO go to question 10',
    subs: [
      { id: 'f9a', label: '9a.', text: CONTROL_Q, note: CONTROL_NOTE },
      { id: 'f9b', label: '9b.', text: 'Do you have any impairment in walking or mobility?' },
      { id: 'f9c', label: '9c.', text: 'Have you experienced a stroke or impairment in nerves or muscles in the past 6 months?' },
    ],
  },
  {
    id: 'f10',
    number: 10,
    text: 'Do you have any other medical condition not listed above or do you have two or more medical conditions?',
    presentInstruction: 'If you have other medical conditions, answer questions 10a-10c',
    absentInstruction: 'If NO read the Page 4 recommendations',
    subs: [
      {
        id: 'f10a',
        label: '10a.',
        text: 'Have you experienced a blackout, fainted, or lost consciousness as a result of a head injury within the last 12 months OR have you had a diagnosed concussion within the last 12 months?',
      },
      {
        id: 'f10b',
        label: '10b.',
        text: 'Do you have a medical condition that is not listed (such as epilepsy, neurological conditions, kidney problems)?',
      },
      { id: 'f10c', label: '10c.', text: 'Do you currently live with two or more medical conditions?' },
    ],
  },
];

export const FOLLOWUP_LIST_PROMPT = 'PLEASE LIST YOUR MEDICAL CONDITION(S) AND ANY RELATED MEDICATIONS HERE:';
export const FOLLOWUP_GO_TO_PAGE4 = 'GO to Page 4 for recommendations about your current medical condition(s) and sign the PARTICIPANT DECLARATION.';

export const PAGE4_ALL_NO_HEADING =
  'If you answered NO to all of the FOLLOW-UP questions (pgs. 2-3) about your medical condition, you are ready to become more physically active - sign the PARTICIPANT DECLARATION below:';
export const PAGE4_ALL_NO_POINTS = [
  'It is advised that you consult a qualified exercise professional to help you develop a safe and effective physical activity plan to meet your health needs.',
  'You are encouraged to start slowly and build up gradually - 20 to 60 minutes of low to moderate intensity exercise, 3-5 days per week including aerobic and muscle strengthening exercises.',
  'As you progress, you should aim to accumulate 150 minutes or more of moderate intensity physical activity per week.',
  'If you are over the age of 45 yr and NOT accustomed to regular vigorous to maximal effort exercise, consult a qualified exercise professional before engaging in this intensity of exercise.',
];
export const PAGE4_ANY_YES_HEADING = 'If you answered YES to one or more of the follow-up questions about your medical condition:';
export const PAGE4_ANY_YES_TEXT =
  'You should seek further information before becoming more physically active or engaging in a fitness appraisal. You should complete the specially designed online screening and exercise recommendations program - the ePARmed-X+ at www.eparmedx.com and/or visit a qualified exercise professional to work through the ePARmed-X+ and for further information.';
export const DELAY_POINTS_PAGE4 = [
  'You are currently experiencing a temporary illness, such as a cold or fever. It is best to wait until you feel better.',
  'You are pregnant. In this case, talk to your health care practitioner, physician, qualified exercise professional, and/or complete the ePARmed-X+ at www.eparmedx.com before becoming more physically active.',
  'Your health changes. Talk to your health care practitioner, physician, or qualified exercise professional before continuing with any physical activity program.',
];
export const PAGE4_TERMS =
  'You are encouraged to photocopy the PAR-Q+. You must use the entire questionnaire and NO changes are permitted. The authors, the PAR-Q+ Collaboration, partner organizations, and their agents assume no liability for persons who undertake physical activity and/or make use of the PAR-Q+ or ePARmed-X+. If in doubt after completing the questionnaire, consult your doctor prior to physical activity.';

export const DECLARATION_HEADING = 'PARTICIPANT DECLARATION';
export const DECLARATION_INTRO = 'All persons who have completed the PAR-Q+ please read and sign the declaration below.';
export const DECLARATION_GUARDIAN =
  'If you are less than the legal age required for consent or require the assent of a care provider, your parent, guardian or care provider must also sign this form.';
export const DECLARATION_TEXT =
  'I, the undersigned, have read, understood to my full satisfaction and completed this questionnaire. I acknowledge that this physical activity clearance is valid for a maximum of 12 months from the date it is completed and becomes invalid if my condition changes. I also acknowledge that the community/fitness center may retain a copy of this form for records. In these instances, it will maintain the confidentiality of the same, complying with applicable law.';

export const PARQ_CITATION =
  'Warburton DER, Jamnik VK, Bredin SSD, and Gledhill N on behalf of the PAR-Q+ Collaboration. The Physical Activity Readiness Questionnaire for Everyone (PAR-Q+) and Electronic Physical Activity Readiness Medical Examination (ePARmed-X+). Health & Fitness Journal of Canada 4(2):3-23, 2011.';

// ---------- Logic ----------

export type Answer = 'yes' | 'no';
export type ParqAnswers = Record<string, Answer | undefined>;

export type ParqOutcome =
  /** All 7 general questions NO. */
  | 'cleared'
  /** At least one general YES, but every follow-up sub-question NO. */
  | 'cleared-after-followup'
  /** At least one follow-up sub-question YES: seek further information (ePARmed-X+ / professional). */
  | 'seek-advice'
  /** Not every needed question is answered yet. */
  | 'incomplete';

export function anyGeneralYes(a: ParqAnswers): boolean {
  return GENERAL_QUESTIONS.some((q) => a[q.id] === 'yes');
}

/** IDs of every question that must be answered given the answers so far, in display order. */
export function requiredQuestionIds(a: ParqAnswers): string[] {
  const ids = GENERAL_QUESTIONS.map((q) => q.id);
  if (!anyGeneralYes(a)) return ids;
  for (const s of FOLLOWUP_SECTIONS) {
    ids.push(s.id);
    if (a[s.id] === 'yes') ids.push(...s.subs.map((x) => x.id));
  }
  return ids;
}

export function evaluateParq(a: ParqAnswers): ParqOutcome {
  const required = requiredQuestionIds(a);
  if (required.some((id) => a[id] !== 'yes' && a[id] !== 'no')) return 'incomplete';
  if (!anyGeneralYes(a)) return 'cleared';
  const subYes = FOLLOWUP_SECTIONS.some((s) => a[s.id] === 'yes' && s.subs.some((x) => a[x.id] === 'yes'));
  return subYes ? 'seek-advice' : 'cleared-after-followup';
}

/** The PAR-Q+ clearance is valid for a maximum of 12 months from the date it is completed. */
export function parqExpired(completedAt: Date, now: Date): boolean {
  const expiry = new Date(completedAt);
  expiry.setFullYear(expiry.getFullYear() + 1);
  return now.getTime() >= expiry.getTime();
}
