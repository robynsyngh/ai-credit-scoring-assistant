import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { SimulationInput, SimulationResult } from '@credit-scoring/shared-types';
import { AxiosError } from 'axios';
import { RecommendationBadge, RiskBadge } from '../components/Badge';
import { ScoreGauge } from '../components/ScoreGauge';
import { ErrorBanner, Spinner } from '../components/States';
import { useApplicant } from '../hooks/useApplicants';
import { useAssessments } from '../hooks/useAssessments';
import { toErrorMessage } from '../lib/api';
import { assessmentsApi } from '../lib/endpoints';
import { currency } from '../lib/format';

interface SliderConfig {
  key: keyof SimulationInput;
  label: string;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
}

const sliders: SliderConfig[] = [
  { key: 'monthlyIncome', label: 'Monthly Income', min: 0, max: 20000, step: 100, format: currency },
  { key: 'monthlyExpenses', label: 'Monthly Expenses', min: 0, max: 20000, step: 100, format: currency },
  { key: 'existingMonthlyDebt', label: 'Existing Monthly Debt', min: 0, max: 20000, step: 100, format: currency },
  { key: 'avgBalance', label: 'Average Balance', min: 0, max: 50000, step: 100, format: currency },
  { key: 'billPaymentRate', label: 'Bill Payment Rate', min: 0, max: 100, step: 1, format: (v) => `${v}%` },
];

export function WhatIfSimulator() {
  const { id } = useParams();
  const applicantId = Number(id);
  const applicantQuery = useApplicant(applicantId);
  const assessmentsQuery = useAssessments();

  const latestAssessment = useMemo(
    () =>
      (assessmentsQuery.data ?? []).find((a) => a.applicantId === applicantId),
    [assessmentsQuery.data, applicantId],
  );

  const [values, setValues] = useState<SimulationInput | null>(null);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [pending, setPending] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);
  const requestSeq = useRef(0);

  useEffect(() => {
    if (applicantQuery.data && !values) {
      setValues({
        monthlyIncome: applicantQuery.data.monthlyIncome,
        monthlyExpenses: applicantQuery.data.monthlyExpenses,
        avgBalance: applicantQuery.data.avgBalance,
        billPaymentRate: applicantQuery.data.billPaymentRate,
        existingMonthlyDebt: applicantQuery.data.existingMonthlyDebt,
      });
    }
  }, [applicantQuery.data, values]);

  useEffect(() => {
    if (!values || !Number.isFinite(applicantId)) return;

    const controller = new AbortController();
    const seq = ++requestSeq.current;

    const handle = setTimeout(() => {
      setPending(true);
      setSimError(null);
      assessmentsApi
        .simulate(applicantId, values, controller.signal)
        .then((data) => {
          if (seq === requestSeq.current) setResult(data);
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          if (err instanceof AxiosError && err.code === 'ERR_CANCELED') return;
          if (seq === requestSeq.current) {
            setSimError(toErrorMessage(err));
          }
        })
        .finally(() => {
          if (seq === requestSeq.current) setPending(false);
        });
    }, 250);

    return () => {
      clearTimeout(handle);
      controller.abort();
    };
  }, [values, applicantId]);

  const expenseRatio = useMemo(() => {
    if (!values || values.monthlyIncome <= 0) return null;
    return Math.round((values.monthlyExpenses / values.monthlyIncome) * 100);
  }, [values]);

  if (applicantQuery.isLoading) return <Spinner label="Loading applicant…" />;
  if (applicantQuery.isError)
    return <ErrorBanner message={toErrorMessage(applicantQuery.error)} />;
  if (!values || !applicantQuery.data) return null;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-4 text-sm">
          <Link to="/" className="text-brand-600 hover:underline">
            ← Back to dashboard
          </Link>
          {latestAssessment && (
            <Link
              to={`/assessments/${latestAssessment.id}`}
              className="text-brand-600 hover:underline"
            >
              View applicant detail →
            </Link>
          )}
        </div>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          What-If Simulator
        </h1>
        <p className="text-sm text-slate-500">
          Adjust {applicantQuery.data.fullName}&apos;s signals to see how the
          score responds in real time. Changes are not saved.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card space-y-6">
          {sliders.map((s) => (
            <div key={s.key}>
              <div className="mb-1 flex items-center justify-between">
                <label className="label mb-0">{s.label}</label>
                <span className="text-sm font-semibold text-slate-700">
                  {s.format(values[s.key])}
                </span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={values[s.key]}
                onChange={(e) =>
                  setValues((prev) =>
                    prev ? { ...prev, [s.key]: Number(e.target.value) } : prev,
                  )
                }
                className="w-full accent-brand-600"
              />
            </div>
          ))}
          {expenseRatio !== null && (
            <p className="text-xs text-slate-500">
              Expense ratio:{' '}
              <span className="font-medium text-slate-700">
                {expenseRatio}%
              </span>{' '}
              of income
            </p>
          )}
        </div>

        <div className="card flex flex-col items-center justify-center gap-4">
          {result ? (
            <>
              <ScoreGauge score={result.creditScore} />
              <div className="flex flex-col items-center gap-2">
                <RiskBadge grade={result.riskGrade} />
                <RecommendationBadge recommendation={result.recommendation} />
              </div>
              {pending && (
                <span className="text-xs text-slate-400">Updating…</span>
              )}
            </>
          ) : (
            <Spinner label="Calculating…" />
          )}
          {simError && <ErrorBanner message={simError} />}
        </div>
      </div>
    </div>
  );
}
