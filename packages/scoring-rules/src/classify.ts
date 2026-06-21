import {
  RISK_THRESHOLDS,
  type Recommendation,
  type RiskGrade,
} from '@credit-scoring/shared-types';

/** Map a 0-100 credit score onto a risk grade. */
export function classifyRisk(creditScore: number): RiskGrade {
  if (creditScore >= RISK_THRESHOLDS.LOW_RISK) return 'LOW_RISK';
  if (creditScore >= RISK_THRESHOLDS.MEDIUM_RISK) return 'MEDIUM_RISK';
  if (creditScore >= RISK_THRESHOLDS.MANUAL_REVIEW) return 'MANUAL_REVIEW';
  return 'HIGH_RISK';
}

/** Map a risk grade onto a lending recommendation. */
export function recommend(riskGrade: RiskGrade): Recommendation {
  switch (riskGrade) {
    case 'LOW_RISK':
    case 'MEDIUM_RISK':
      return 'APPROVE';
    case 'MANUAL_REVIEW':
      return 'REFER_TO_UNDERWRITER';
    case 'HIGH_RISK':
    default:
      return 'REJECT';
  }
}
