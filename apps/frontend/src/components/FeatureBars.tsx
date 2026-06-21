import type { FeatureContribution } from '@credit-scoring/shared-types';

function barColor(score: number): string {
  if (score >= 80) return 'bg-green-500';
  if (score >= 60) return 'bg-yellow-500';
  if (score >= 40) return 'bg-orange-500';
  return 'bg-red-500';
}

export function FeatureBars({
  contributions,
}: {
  contributions: FeatureContribution[];
}) {
  return (
    <div className="space-y-4">
      {contributions.map((c) => (
        <div key={c.feature}>
          <div className="mb-1 flex items-center justify-between text-sm">
            <span className="font-medium text-slate-700">{c.label}</span>
            <span className="text-slate-500">
              {c.normalizedScore}/100 · wt {Math.round(c.weight * 100)}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full ${barColor(c.normalizedScore)}`}
              style={{ width: `${c.normalizedScore}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-slate-500">{c.insight}</p>
        </div>
      ))}
    </div>
  );
}
