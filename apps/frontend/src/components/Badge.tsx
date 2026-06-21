import type {
  Recommendation,
  RiskGrade,
} from '@credit-scoring/shared-types';
import { humanize, recommendationColor, riskColor } from '../lib/format';

export function RiskBadge({ grade }: { grade: RiskGrade }) {
  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${riskColor[grade]}`}
    >
      {humanize(grade)}
    </span>
  );
}

export function RecommendationBadge({
  recommendation,
}: {
  recommendation: Recommendation;
}) {
  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${recommendationColor[recommendation]}`}
    >
      {humanize(recommendation)}
    </span>
  );
}
