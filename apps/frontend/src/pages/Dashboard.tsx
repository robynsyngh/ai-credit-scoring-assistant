import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Assessment } from '@credit-scoring/shared-types';
import { RecommendationBadge, RiskBadge } from '../components/Badge';
import { EmptyState, ErrorBanner, Spinner } from '../components/States';
import { useApplicants } from '../hooks/useApplicants';
import { useAssessments, useRunAssessment } from '../hooks/useAssessments';
import { toErrorMessage } from '../lib/api';
import { currency, humanize, scoreColor } from '../lib/format';

export function Dashboard() {
  const navigate = useNavigate();
  const applicantsQuery = useApplicants();
  const assessmentsQuery = useAssessments();
  const runAssessment = useRunAssessment();

  const latestByApplicant = useMemo(() => {
    const map = new Map<number, Assessment>();
    for (const a of assessmentsQuery.data ?? []) {
      if (!map.has(a.applicantId)) map.set(a.applicantId, a);
    }
    return map;
  }, [assessmentsQuery.data]);

  if (applicantsQuery.isLoading) return <Spinner label="Loading applicants…" />;
  if (applicantsQuery.isError)
    return <ErrorBanner message={toErrorMessage(applicantsQuery.error)} />;

  const applicants = applicantsQuery.data ?? [];

  const handleRun = async (applicantId: number) => {
    const detail = await runAssessment.mutateAsync(applicantId);
    navigate(`/assessments/${detail.id}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">
            Applicants and their latest credit assessments.
          </p>
        </div>
        <Link to="/applicants/new" className="btn-primary">
          + New Applicant
        </Link>
      </div>

      {runAssessment.isError && (
        <ErrorBanner message={toErrorMessage(runAssessment.error)} />
      )}

      {applicants.length === 0 ? (
        <EmptyState
          title="No applicants yet"
          description="Create your first applicant to generate a credit assessment."
        />
      ) : (
        <div className="card overflow-hidden p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Applicant</th>
                <th className="px-4 py-3">Income</th>
                <th className="px-4 py-3">Score</th>
                <th className="px-4 py-3">Risk</th>
                <th className="px-4 py-3">Recommendation</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {applicants.map((applicant) => {
                const assessment = latestByApplicant.get(applicant.id);
                return (
                  <tr key={applicant.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">
                        {applicant.fullName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {humanize(applicant.incomeType)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {currency(applicant.monthlyIncome)}/mo
                    </td>
                    <td className="px-4 py-3">
                      {assessment ? (
                        <span
                          className={`font-semibold ${scoreColor(assessment.creditScore)}`}
                        >
                          {assessment.creditScore}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {assessment ? (
                        <RiskBadge grade={assessment.riskGrade} />
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {assessment ? (
                        <RecommendationBadge
                          recommendation={assessment.recommendation}
                        />
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        {assessment ? (
                          <Link
                            to={`/assessments/${assessment.id}`}
                            className="btn-secondary px-3 py-1 text-xs"
                          >
                            View
                          </Link>
                        ) : (
                          <button
                            className="btn-primary px-3 py-1 text-xs"
                            disabled={runAssessment.isPending}
                            onClick={() => handleRun(applicant.id)}
                          >
                            {runAssessment.isPending
                              ? 'Scoring…'
                              : 'Run assessment'}
                          </button>
                        )}
                        <Link
                          to={`/applicants/${applicant.id}/simulate`}
                          className="btn-secondary px-3 py-1 text-xs"
                        >
                          Simulate
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
