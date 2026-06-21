import { Link } from 'react-router-dom';
import { FAIRNESS_MIN_SEGMENT_SIZE } from '@credit-scoring/shared-types';
import { EmptyState, ErrorBanner, Spinner } from '../components/States';
import { useFairness } from '../hooks/useAssessments';
import { toErrorMessage } from '../lib/api';

const pct = (value: number): string => `${Math.round(value * 100)}%`;

export function FairnessDashboard() {
  const query = useFairness();

  if (query.isLoading) return <Spinner label="Computing fairness report…" />;
  if (query.isError) return <ErrorBanner message={toErrorMessage(query.error)} />;
  if (!query.data) return null;

  const report = query.data;
  const hasData = report.segments.length > 0;

  return (
    <div className="space-y-6">
      <div>
        <Link to="/" className="text-sm text-brand-600 hover:underline">
          ← Back to dashboard
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          Bias &amp; Fairness Monitor
        </h1>
        <p className="text-sm text-slate-500">
          Approval rates across income-type segments, screened with the
          four-fifths (80%) rule. {report.sampleSize} assessed applicant(s).
        </p>
      </div>

      {!hasData ? (
        <EmptyState
          title="No assessments yet"
          description="Run a few assessments across different income types to see fairness metrics."
        />
      ) : (
        <>
          <div
            className={`rounded-lg border p-4 ${
              report.disparateImpact
                ? 'border-red-200 bg-red-50'
                : 'border-green-200 bg-green-50'
            }`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex h-2.5 w-2.5 rounded-full ${
                  report.disparateImpact ? 'bg-red-500' : 'bg-green-500'
                }`}
              />
              <h2 className="text-sm font-semibold text-slate-800">
                {report.disparateImpact
                  ? 'Potential disparate impact detected'
                  : 'No disparate impact detected'}
              </h2>
            </div>
            <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-slate-600">
              {report.notes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
            {report.referenceSegment && (
              <p className="mt-2 text-xs text-slate-500">
                Reference (highest approval rate):{' '}
                <span className="font-medium text-slate-700">
                  {report.referenceSegment}
                </span>{' '}
                · four-fifths threshold {pct(report.fourFifthsThreshold)}
              </p>
            )}
          </div>

          <div className="card overflow-hidden p-0">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Segment</th>
                  <th className="px-4 py-3">Applicants</th>
                  <th className="px-4 py-3">Approval Rate</th>
                  <th className="px-4 py-3">Approve / Refer / Reject</th>
                  <th className="px-4 py-3">Avg Score</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.segments.map((s) => {
                  const flagged = report.flaggedSegments.includes(s.segment);
                  return (
                    <tr key={s.segment} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {s.segment}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{s.total}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {pct(s.approvalRate)}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {s.approvals} / {s.referrals} / {s.rejections}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {s.avgCreditScore}
                      </td>
                      <td className="px-4 py-3">
                        {flagged ? (
                          <span className="rounded-full border border-red-200 bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">
                            Flagged
                          </span>
                        ) : s.total < FAIRNESS_MIN_SEGMENT_SIZE ? (
                          <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                            Excluded
                          </span>
                        ) : (
                          <span className="rounded-full border border-green-200 bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
                            OK
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-slate-400">
            This is a screening heuristic to support human review, not an
            automated decision. Disparities may reflect genuine differences in
            financial profiles and should be investigated, not auto-corrected.
          </p>
        </>
      )}
    </div>
  );
}
