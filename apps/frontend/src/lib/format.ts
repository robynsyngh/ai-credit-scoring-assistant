import type {
  Recommendation,
  RiskGrade,
} from '@credit-scoring/shared-types';

export function humanize(value: string): string {
  return value
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/^\w/, (c) => c.toUpperCase());
}

export function currency(value: number): string {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

export const riskColor: Record<RiskGrade, string> = {
  LOW_RISK: 'bg-green-100 text-green-800 border-green-200',
  MEDIUM_RISK: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  MANUAL_REVIEW: 'bg-orange-100 text-orange-800 border-orange-200',
  HIGH_RISK: 'bg-red-100 text-red-800 border-red-200',
};

export const recommendationColor: Record<Recommendation, string> = {
  APPROVE: 'bg-green-100 text-green-800 border-green-200',
  REFER_TO_UNDERWRITER: 'bg-orange-100 text-orange-800 border-orange-200',
  REJECT: 'bg-red-100 text-red-800 border-red-200',
};

export function scoreColor(score: number): string {
  if (score >= 80) return 'text-green-600';
  if (score >= 60) return 'text-yellow-600';
  if (score >= 40) return 'text-orange-600';
  return 'text-red-600';
}
