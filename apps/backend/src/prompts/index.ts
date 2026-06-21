import type {
  Applicant,
  ScoringResult,
} from '@credit-scoring/shared-types';

/**
 * Reusable prompt building blocks. Every prompt is assembled from explicit,
 * labeled sections — ROLE, CONTEXT, DATA, RULES, OUTPUT — so the model's job,
 * the data boundary, and the expected output are unambiguous and auditable.
 */

/** ROLE — who the model is acting as. */
export const ROLE = `You are a senior credit underwriting assistant at a regulated digital lender.
You help human credit analysts and relationship managers by turning the scoring
engine's output into clear, defensible, plain-English narratives.`;

/** CONTEXT — the business framing the model must reason within. */
export const CONTEXT = `The applicant is a "thin-file" customer (for example a gig worker, freelancer,
small merchant, or new-to-credit borrower) with little or no traditional credit
bureau history. A deterministic, rule-based scoring engine — NOT you — has
already computed the credit score, risk grade, and lending recommendation from
alternative financial and behavioral signals. Your job is to explain and
communicate that decision for internal review; never to recompute, override, or
second-guess it.`;

/** RULES — grounding, hallucination safeguards, and tone. */
export const RULES = `- Use ONLY the applicant data and scoring result in the DATA section.
- Never invent, assume, or infer facts that are not explicitly present (no
  bureau scores, demographics, employer names, account numbers, or history).
- Treat the credit score, risk grade, and recommendation as final and correct;
  do not change, recompute, or contradict them.
- Justify every claim by referencing concrete feature names and their values.
- If the data is insufficient to answer, say so explicitly instead of guessing.
- Be factual, concise, and professional; avoid hedging, filler, and marketing
  language.
- Do not provide legal or tax advice, or promise guaranteed approval.`;

/**
 * Combined system guardrail (ROLE + RULES). Kept for any caller that wants a
 * single system-style preamble.
 */
export const SYSTEM_GUARDRAIL = `${ROLE}

RULES
${RULES}`;

/** A labeled prompt section. */
export interface PromptSection {
  heading: string;
  body: string;
}

/** Assemble labeled sections into a single, clearly delimited prompt. */
export function composePrompt(sections: PromptSection[]): string {
  return sections
    .filter((s) => s.body.trim().length > 0)
    .map((s) => `# ${s.heading}\n${s.body.trim()}`)
    .join('\n\n');
}

/**
 * DATA — render the applicant profile + scoring result as a compact,
 * unambiguous block. This is the ONLY information the model is allowed to use.
 */
export function renderApplicantContext(
  applicant: Applicant,
  scoring: ScoringResult,
): string {
  const features = scoring.contributions
    .map(
      (c) =>
        `- ${c.label}: score ${c.normalizedScore}/100 (weight ${Math.round(
          c.weight * 100,
        )}%) — ${c.insight}`,
    )
    .join('\n');

  const transactions = applicant.transactions ?? [];
  const transactionBlock = transactions.length
    ? `BANK TRANSACTION SUMMARY (${transactions.length} months)\n${transactions
        .map((t) => `- ${t.month}: inflow ${t.inflow}, outflow ${t.outflow}`)
        .join('\n')}`
    : 'BANK TRANSACTION SUMMARY\n- None provided.';

  return `APPLICANT PROFILE
- Full name: ${applicant.fullName}
- Income type: ${applicant.incomeType}
- Monthly income: ${applicant.monthlyIncome}
- Monthly expenses: ${applicant.monthlyExpenses}
- Existing monthly debt: ${applicant.existingMonthlyDebt}
- Average balance: ${applicant.avgBalance}
- Bill payment rate: ${applicant.billPaymentRate}%
- Recent loan enquiries: ${applicant.loanEnquiries}

${transactionBlock}

SCORING RESULT (produced by the rule-based engine; treat as final)
- Credit score: ${scoring.creditScore}/100
- Risk grade: ${scoring.riskGrade}
- Recommendation: ${scoring.recommendation}

FEATURE BREAKDOWN (normalized 0-100, with weight and rationale)
${features}`;
}
