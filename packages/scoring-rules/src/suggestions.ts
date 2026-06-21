import type {
  FeatureContribution,
  ScoringFeatures,
} from '@credit-scoring/shared-types';

/**
 * Produce a human-readable insight for a single feature based on its
 * normalized 0-100 score. Used for both UI contributions and PDF reports.
 */
export function featureInsight(
  feature: keyof ScoringFeatures,
  normalizedScore: number,
): string {
  const strong = normalizedScore >= 75;
  const weak = normalizedScore < 50;

  switch (feature) {
    case 'incomeStability':
      if (strong) return 'Income source is stable and predictable.';
      if (weak) return 'Irregular income source increases uncertainty.';
      return 'Income source carries moderate variability.';
    case 'expenseRatio':
      if (strong) return 'Expenses are well below income, leaving healthy headroom.';
      if (weak) return 'Expenses consume most of monthly income.';
      return 'Expense burden is moderate relative to income.';
    case 'paymentDiscipline':
      if (strong) return 'Strong track record of paying bills on time.';
      if (weak) return 'Frequent missed or late bill payments.';
      return 'Inconsistent bill payment behavior.';
    case 'avgBalanceHealth':
      if (strong) return 'Maintains a comfortable cash reserve.';
      if (weak) return 'Minimal cash buffer to absorb shocks.';
      return 'Holds a limited but non-trivial cash buffer.';
    case 'loanInquiryRisk':
      if (strong) return 'Few recent credit enquiries.';
      if (weak) return 'High volume of recent credit enquiries.';
      return 'Some recent credit-seeking activity.';
    case 'debtBurden':
      if (strong) return 'Low existing debt relative to income.';
      if (weak) return 'Existing debt consumes a large share of income.';
      return 'Moderate existing debt load relative to income.';
    case 'cashFlowStability':
      if (strong) return 'Monthly inflows are consistent and predictable.';
      if (weak) return 'Monthly inflows fluctuate significantly.';
      return 'Monthly inflows show moderate fluctuation.';
    case 'spendingVolatility':
      if (strong) return 'Spending is steady month to month.';
      if (weak) return 'Spending is erratic month to month.';
      return 'Spending shows moderate month-to-month variation.';
    default:
      return '';
  }
}

/**
 * Build prioritized, actionable suggestions from the weakest contributing
 * features. Returns the most impactful items first.
 */
export function buildImprovementSuggestions(
  contributions: FeatureContribution[],
): string[] {
  const suggestionByFeature: Record<keyof ScoringFeatures, string> = {
    incomeStability:
      'Document recurring income (contracts, invoices, payroll) to demonstrate stability.',
    expenseRatio:
      'Reduce recurring monthly expenses to lower the expense-to-income ratio.',
    paymentDiscipline:
      'Pay all bills on or before the due date for several consecutive cycles.',
    avgBalanceHealth:
      'Build a cash buffer of at least three months of expenses.',
    loanInquiryRisk:
      'Avoid applying for new credit and let recent enquiries age out.',
    debtBurden:
      'Pay down existing EMIs or card balances to lower the debt-to-income ratio.',
    cashFlowStability:
      'Stabilize monthly inflows by consolidating income into one account and smoothing payout timing.',
    spendingVolatility:
      'Keep monthly spending consistent and avoid large irregular outflows.',
  };

  return contributions
    .filter((c) => c.normalizedScore < 75)
    .sort((a, b) => a.normalizedScore - b.normalizedScore)
    .map((c) => suggestionByFeature[c.feature]);
}
