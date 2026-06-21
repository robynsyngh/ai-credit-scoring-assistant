import type {
  FeatureContribution,
  ScoringFeatures,
  ScoringResult,
} from '@credit-scoring/shared-types';
import { classifyRisk, recommend } from './classify.js';
import {
  computeFeatures,
  debtToIncomeRatio,
  expenseRatio,
  transactionStats,
  type FeatureInput,
} from './features.js';
import {
  buildImprovementSuggestions,
  featureInsight,
} from './suggestions.js';
import { FEATURE_LABELS, FEATURE_WEIGHTS } from './weights.js';

// Deterministic display order; transaction-derived features sit at the end.
const ORDER: (keyof ScoringFeatures)[] = [
  'incomeStability',
  'expenseRatio',
  'paymentDiscipline',
  'debtBurden',
  'avgBalanceHealth',
  'cashFlowStability',
  'spendingVolatility',
  'loanInquiryRisk',
];

function rawValueFor(
  feature: keyof ScoringFeatures,
  input: FeatureInput,
): number {
  const stats = transactionStats(input.transactions);
  switch (feature) {
    case 'incomeStability':
      return input.monthlyIncome;
    case 'expenseRatio':
      return expenseRatio(input);
    case 'paymentDiscipline':
      return input.billPaymentRate;
    case 'avgBalanceHealth':
      return input.avgBalance;
    case 'loanInquiryRisk':
      return input.loanEnquiries;
    case 'debtBurden':
      return debtToIncomeRatio(input);
    case 'cashFlowStability':
      return stats.inflowCv;
    case 'spendingVolatility':
      return stats.outflowCv;
    default:
      return 0;
  }
}

/**
 * Core deterministic scoring engine. Pure function: given the same input it
 * always returns the same result, which makes it trivially testable and safe
 * to reuse in the What-If simulator.
 *
 * Only features that are actually available contribute to the score; their
 * weights are renormalized to sum to 1.0 so the result is always 0-100
 * regardless of whether optional transaction data was supplied.
 */
export function scoreApplicant(input: FeatureInput): ScoringResult {
  const features = computeFeatures(input);

  const available = ORDER.filter((feature) => features[feature] !== undefined);
  const totalWeight = available.reduce(
    (sum, feature) => sum + FEATURE_WEIGHTS[feature],
    0,
  );

  const contributions: FeatureContribution[] = available.map((feature) => {
    const normalizedScore = features[feature] as number;
    const weight = totalWeight > 0 ? FEATURE_WEIGHTS[feature] / totalWeight : 0;
    const weightedScore = Math.round(normalizedScore * weight * 100) / 100;
    return {
      feature,
      label: FEATURE_LABELS[feature],
      rawValue: rawValueFor(feature, input),
      normalizedScore,
      weight: Math.round(weight * 1000) / 1000,
      weightedScore,
      insight: featureInsight(feature, normalizedScore),
    };
  });

  const creditScore = clampScore(
    Math.round(
      available.reduce(
        (sum, feature) =>
          sum +
          (features[feature] as number) *
            (totalWeight > 0 ? FEATURE_WEIGHTS[feature] / totalWeight : 0),
        0,
      ),
    ),
  );

  const riskGrade = classifyRisk(creditScore);
  const recommendation = recommend(riskGrade);
  const improvementSuggestions = buildImprovementSuggestions(contributions);

  return {
    creditScore,
    riskGrade,
    recommendation,
    features,
    contributions,
    improvementSuggestions,
  };
}

const clampScore = (value: number): number =>
  Math.max(0, Math.min(100, value));
