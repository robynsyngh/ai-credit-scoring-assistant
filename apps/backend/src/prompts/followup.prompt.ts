import type {
  Applicant,
  ScoringResult,
} from '@credit-scoring/shared-types';
import {
  CONTEXT,
  ROLE,
  RULES,
  composePrompt,
  renderApplicantContext,
} from './index';

/** Detect improvement/eligibility questions for dedicated prompt routing. */
export function isImprovementQuestion(question: string): boolean {
  return /improve|eligib|better|increase/i.test(question);
}

/**
 * Prompt template: answer an underwriter/customer follow-up question.
 * Structured as ROLE → CONTEXT → DATA → QUESTION → TASK → RULES → OUTPUT.
 */
export function buildFollowUpPrompt(
  applicant: Applicant,
  scoring: ScoringResult,
  question: string,
): string {
  return composePrompt([
    { heading: 'ROLE', body: ROLE },
    { heading: 'CONTEXT', body: CONTEXT },
    { heading: 'DATA', body: renderApplicantContext(applicant, scoring) },
    { heading: 'QUESTION', body: question.trim() },
    {
      heading: 'TASK',
      body: `Answer the QUESTION for the credit analyst using only the DATA. If the
question asks how to improve eligibility, give concrete, actionable steps tied
to the applicant's weakest features. If the question cannot be answered from the
DATA, say so explicitly.`,
    },
    { heading: 'RULES', body: RULES },
    {
      heading: 'OUTPUT',
      body: `- At most 6 sentences of plain business English.
- Ground every statement in named features and their values.
- For improvement questions, list specific steps tied to the lowest-scoring
  features; do not promise a specific score change or guaranteed approval.`,
    },
  ]);
}

/** Prompt template: generate improvement suggestions for the applicant. */
export function buildImprovementPrompt(
  applicant: Applicant,
  scoring: ScoringResult,
): string {
  return buildFollowUpPrompt(
    applicant,
    scoring,
    'How can this applicant improve their eligibility?',
  );
}
