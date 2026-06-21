import type {
  IncomeType,
  MonthlyTransactionSummary,
  ScoringFeatures,
} from '@credit-scoring/shared-types';

/** Inputs the feature calculators operate on. */
export interface FeatureInput {
  incomeType: IncomeType;
  monthlyIncome: number;
  monthlyExpenses: number;
  billPaymentRate: number;
  loanEnquiries: number;
  avgBalance: number;
  existingMonthlyDebt: number;
  transactions?: MonthlyTransactionSummary[];
}

/** Minimum months of transaction history required to derive cash-flow signals. */
export const MIN_TRANSACTION_MONTHS = 2;

/** Clamp a value into the inclusive [min, max] range. */
export const clamp = (value: number, min = 0, max = 100): number =>
  Math.max(min, Math.min(max, value));

const round = (value: number): number => Math.round(value * 100) / 100;

const mean = (values: number[]): number =>
  values.length ? values.reduce((s, v) => s + v, 0) / values.length : 0;

const stdDev = (values: number[]): number => {
  if (values.length < 2) return 0;
  const m = mean(values);
  const variance =
    values.reduce((s, v) => s + (v - m) ** 2, 0) / values.length;
  return Math.sqrt(variance);
};

/**
 * Coefficient of variation (std/mean). A unit-less measure of dispersion that
 * lets us compare volatility across applicants with very different incomes.
 */
export const coefficientOfVariation = (values: number[]): number => {
  const m = mean(values);
  if (m <= 0) return 1;
  return stdDev(values) / m;
};

/** Derived statistics from a (possibly absent) transaction history. */
export interface TransactionStats {
  available: boolean;
  months: number;
  inflowCv: number;
  outflowCv: number;
}

export function transactionStats(
  transactions?: MonthlyTransactionSummary[],
): TransactionStats {
  const rows = transactions ?? [];
  if (rows.length < MIN_TRANSACTION_MONTHS) {
    return { available: false, months: rows.length, inflowCv: 0, outflowCv: 0 };
  }
  const inflows = rows.map((r) => r.inflow);
  const outflows = rows.map((r) => r.outflow);
  return {
    available: true,
    months: rows.length,
    inflowCv: round(coefficientOfVariation(inflows)),
    outflowCv: round(coefficientOfVariation(outflows)),
  };
}

/**
 * Income stability: how predictable the applicant's income is. Salaried
 * earners are the most stable; gig/freelance income is inherently lumpier.
 * A small income-size bonus rewards higher absolute income.
 */
export function incomeStabilityScore(input: FeatureInput): number {
  const baseByType: Record<IncomeType, number> = {
    SALARIED: 90,
    SELF_EMPLOYED: 70,
    MERCHANT: 65,
    FREELANCE: 60,
    GIG: 55,
  };
  const base = baseByType[input.incomeType] ?? 60;

  // Reward income above a subsistence floor, up to +10.
  const incomeBonus = clamp((input.monthlyIncome / 5000) * 10, 0, 10);
  return round(clamp(base * 0.9 + incomeBonus));
}

/**
 * Expense ratio: monthly_expenses / monthly_income. Lower is better.
 * Score is inverted so a low burden maps to a high score.
 */
export function expenseRatioScore(input: FeatureInput): number {
  if (input.monthlyIncome <= 0) return 0;
  const ratio = input.monthlyExpenses / input.monthlyIncome;
  // ratio 0 -> 100, ratio 1 -> 0, clamped.
  return round(clamp((1 - ratio) * 100));
}

/** Raw expense ratio (not the score) for reporting/explainability. */
export function expenseRatio(input: FeatureInput): number {
  if (input.monthlyIncome <= 0) return 1;
  return round(input.monthlyExpenses / input.monthlyIncome);
}

/** Payment discipline: directly derived from on-time bill payment rate. */
export function paymentDisciplineScore(input: FeatureInput): number {
  return round(clamp(input.billPaymentRate));
}

/**
 * Average balance health: relates retained balance to monthly expenses.
 * Roughly three months of expenses in reserve maps to a top score.
 */
export function avgBalanceHealthScore(input: FeatureInput): number {
  const monthlyOutflow = Math.max(input.monthlyExpenses, 1);
  const monthsOfRunway = input.avgBalance / monthlyOutflow;
  // 0 months -> 0, >= 3 months -> 100.
  return round(clamp((monthsOfRunway / 3) * 100));
}

/**
 * Loan inquiry risk: more recent enquiries indicate credit hunger.
 * Inverted so few enquiries map to a high score. Each enquiry costs ~12 pts.
 */
export function loanInquiryRiskScore(input: FeatureInput): number {
  return round(clamp(100 - input.loanEnquiries * 12));
}

/** Raw debt-to-income ratio (existing obligations / income). */
export function debtToIncomeRatio(input: FeatureInput): number {
  if (input.monthlyIncome <= 0) return 1;
  return round(Math.max(0, input.existingMonthlyDebt) / input.monthlyIncome);
}

/**
 * Debt burden: existing recurring obligations relative to income (DTI).
 * A DTI of 0 maps to 100; a DTI of >= 0.5 (half of income to debt) maps to 0.
 */
export function debtBurdenScore(input: FeatureInput): number {
  if (input.monthlyIncome <= 0) return 0;
  const dti = debtToIncomeRatio(input);
  return round(clamp((1 - dti / 0.5) * 100));
}

/**
 * Cash-flow stability: how consistent monthly inflows are. Low variability
 * (coefficient of variation) maps to a high score. Requires transaction data.
 */
export function cashFlowStabilityScore(
  transactions?: MonthlyTransactionSummary[],
): number | undefined {
  const stats = transactionStats(transactions);
  if (!stats.available) return undefined;
  return round(clamp((1 - stats.inflowCv) * 100));
}

/**
 * Spending volatility: how erratic monthly outflows are. Steady spending maps
 * to a high score; erratic spending lowers it. Requires transaction data.
 */
export function spendingVolatilityScore(
  transactions?: MonthlyTransactionSummary[],
): number | undefined {
  const stats = transactionStats(transactions);
  if (!stats.available) return undefined;
  return round(clamp((1 - stats.outflowCv) * 100));
}

/**
 * Compute all engineered features. Transaction-derived features are only
 * included when sufficient bank history is supplied.
 */
export function computeFeatures(input: FeatureInput): ScoringFeatures {
  const features: ScoringFeatures = {
    incomeStability: incomeStabilityScore(input),
    expenseRatio: expenseRatioScore(input),
    paymentDiscipline: paymentDisciplineScore(input),
    avgBalanceHealth: avgBalanceHealthScore(input),
    loanInquiryRisk: loanInquiryRiskScore(input),
    debtBurden: debtBurdenScore(input),
  };

  const cashFlow = cashFlowStabilityScore(input.transactions);
  const spending = spendingVolatilityScore(input.transactions);
  if (cashFlow !== undefined) features.cashFlowStability = cashFlow;
  if (spending !== undefined) features.spendingVolatility = spending;

  return features;
}
