import type { ScoringFeatures } from '@credit-scoring/shared-types';

/**
 * Relative weight of each engineered feature in the final 0-100 score.
 * Weights sum to 1.0 when every feature is available. When transaction-derived
 * features (cash-flow stability, spending volatility) are missing, the engine
 * drops them and renormalizes the remaining weights so the score stays 0-100.
 */
export const FEATURE_WEIGHTS: Record<keyof ScoringFeatures, number> = {
  paymentDiscipline: 0.22,
  expenseRatio: 0.16,
  debtBurden: 0.16,
  incomeStability: 0.14,
  avgBalanceHealth: 0.1,
  cashFlowStability: 0.1,
  spendingVolatility: 0.07,
  loanInquiryRisk: 0.05,
};

export const FEATURE_LABELS: Record<keyof ScoringFeatures, string> = {
  incomeStability: 'Income Stability',
  expenseRatio: 'Expense Ratio',
  paymentDiscipline: 'Payment Discipline',
  avgBalanceHealth: 'Average Balance Health',
  loanInquiryRisk: 'Loan Inquiry Risk',
  debtBurden: 'Debt Burden',
  cashFlowStability: 'Cash-Flow Stability',
  spendingVolatility: 'Spending Volatility',
};
