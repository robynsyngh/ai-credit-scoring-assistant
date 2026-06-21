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

/**
 * Prompt template: explain the overall credit decision in plain language.
 * Structured as ROLE → CONTEXT → DATA → TASK → RULES → OUTPUT.
 */
export function buildExplanationPrompt(
  applicant: Applicant,
  scoring: ScoringResult,
): string {
  return composePrompt([
    { heading: 'ROLE', body: ROLE },
    { heading: 'CONTEXT', body: CONTEXT },
    { heading: 'DATA', body: renderApplicantContext(applicant, scoring) },
    {
      heading: 'TASK',
      body: `Explain to a credit analyst why this applicant received the credit score,
risk grade, and recommendation shown in the SCORING RESULT. Focus on the
features that most influenced the outcome (both strengths and concerns).`,
    },
    { heading: 'RULES', body: RULES },
    {
      heading: 'OUTPUT',
      body: `- 2 to 4 sentences of plain business English; no bullet points or headings.
- Open by stating the score, risk grade, and recommendation.
- Cite the specific features (by name and value) that drove the decision.
- Do not include any data, caveats, or recommendations not supported above.`,
    },
  ]);
}
