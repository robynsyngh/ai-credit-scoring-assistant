import {
  scoreApplicant,
  type FeatureInput,
} from '@credit-scoring/scoring-rules';
import type {
  Applicant,
  ScoringResult,
  SimulationInput,
  SimulationResult,
} from '@credit-scoring/shared-types';

/**
 * Thin backend-facing wrapper around the shared scoring engine. Keeps the
 * controllers/services decoupled from the pure-function package and provides
 * convenience overloads for applicants and What-If simulations.
 */
export class ScoringService {
  scoreFromApplicant(applicant: Applicant): ScoringResult {
    return scoreApplicant(this.toFeatureInput(applicant));
  }

  simulate(base: Applicant, overrides: SimulationInput): SimulationResult {
    const input: FeatureInput = {
      incomeType: base.incomeType,
      monthlyIncome: overrides.monthlyIncome,
      monthlyExpenses: overrides.monthlyExpenses,
      avgBalance: overrides.avgBalance,
      billPaymentRate: overrides.billPaymentRate,
      loanEnquiries: base.loanEnquiries,
      existingMonthlyDebt: overrides.existingMonthlyDebt,
      transactions: base.transactions,
    };
    const result = scoreApplicant(input);
    return {
      creditScore: result.creditScore,
      riskGrade: result.riskGrade,
      recommendation: result.recommendation,
      features: result.features,
    };
  }

  private toFeatureInput(applicant: Applicant): FeatureInput {
    return {
      incomeType: applicant.incomeType,
      monthlyIncome: applicant.monthlyIncome,
      monthlyExpenses: applicant.monthlyExpenses,
      billPaymentRate: applicant.billPaymentRate,
      loanEnquiries: applicant.loanEnquiries,
      avgBalance: applicant.avgBalance,
      existingMonthlyDebt: applicant.existingMonthlyDebt,
      transactions: applicant.transactions,
    };
  }
}

export const scoringService = new ScoringService();
