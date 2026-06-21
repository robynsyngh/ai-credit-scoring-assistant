import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type {
  AskQuestionInput,
  ExplanationSource,
  LlmImageMediaType,
} from '@credit-scoring/shared-types';
import { RecommendationBadge, RiskBadge } from '../components/Badge';
import { FeatureBars } from '../components/FeatureBars';
import { ScoreGauge } from '../components/ScoreGauge';
import { ErrorBanner, Spinner } from '../components/States';
import { useAskQuestion, useAssessment } from '../hooks/useAssessments';
import { api, readFileAsBase64, toErrorMessage } from '../lib/api';
import { assessmentsApi } from '../lib/endpoints';
import { currency, humanize } from '../lib/format';

const SUGGESTED_QUESTIONS = [
  'Why was this customer marked medium risk?',
  'How can this applicant improve eligibility?',
];

const ACCEPTED_ATTACHMENT =
  'application/pdf,image/jpeg,image/png,image/gif,image/webp';

function sourceLabel(source: ExplanationSource): string {
  return source === 'llm' ? 'AI-generated' : 'Local fallback';
}

export function AssessmentDetails() {
  const { id } = useParams();
  const assessmentId = Number(id);
  const query = useAssessment(assessmentId);
  const ask = useAskQuestion(assessmentId);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [answerSource, setAnswerSource] = useState<ExplanationSource | null>(
    null,
  );
  const [attachmentName, setAttachmentName] = useState<string | null>(null);
  const [attachmentInput, setAttachmentInput] = useState<
    Pick<AskQuestionInput, 'pdfBase64' | 'imageBase64' | 'imageMediaType'> | null
  >(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (query.isLoading) return <Spinner label="Loading assessment…" />;
  if (query.isError) return <ErrorBanner message={toErrorMessage(query.error)} />;
  if (!query.data) return <ErrorBanner message="Assessment not found" />;

  const detail = query.data;

  const clearAttachment = () => {
    setAttachmentInput(null);
    setAttachmentName(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const onAttachmentSelected = async (file: File | undefined) => {
    if (!file) {
      clearAttachment();
      return;
    }
    try {
      const base64 = await readFileAsBase64(file);
      if (file.type === 'application/pdf') {
        setAttachmentInput({ pdfBase64: base64 });
      } else if (file.type.startsWith('image/')) {
        setAttachmentInput({
          imageBase64: base64,
          imageMediaType: file.type as LlmImageMediaType,
        });
      } else {
        throw new Error('Unsupported file type');
      }
      setAttachmentName(file.name);
    } catch (err) {
      clearAttachment();
      setDownloadError(toErrorMessage(err));
    }
  };

  const submitQuestion = async (q: string) => {
    setQuestion(q);
    setDownloadError(null);
    const payload: AskQuestionInput = {
      question: q,
      ...attachmentInput,
    };
    const result = await ask.mutateAsync(payload);
    setAnswer(result.answer);
    setAnswerSource(result.source);
  };

  const downloadReport = async () => {
    setDownloading(true);
    setDownloadError(null);
    try {
      const response = await api.get(assessmentsApi.reportUrl(detail.id), {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data as Blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `credit-report-${detail.id}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError(toErrorMessage(err));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link to="/" className="text-sm text-brand-600 hover:underline">
            ← Back to dashboard
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {detail.applicant.fullName}
          </h1>
          <p className="text-sm text-slate-500">
            {humanize(detail.applicant.incomeType)} ·{' '}
            {currency(detail.applicant.monthlyIncome)}/mo income
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to={`/applicants/${detail.applicant.id}/simulate`}
            className="btn-secondary"
          >
            What-If Simulator
          </Link>
          <button
            className="btn-primary"
            onClick={() => void downloadReport()}
            disabled={downloading}
          >
            {downloading ? 'Preparing…' : 'Download PDF'}
          </button>
        </div>
      </div>

      {downloadError && <ErrorBanner message={downloadError} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card flex flex-col items-center justify-center gap-4">
          <ScoreGauge score={detail.creditScore} />
          <div className="flex flex-col items-center gap-2">
            <RiskBadge grade={detail.riskGrade} />
            <RecommendationBadge recommendation={detail.recommendation} />
          </div>
        </div>

        <div className="card lg:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">
              AI Explanation
            </h2>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                detail.explanationSource === 'llm'
                  ? 'bg-blue-100 text-blue-800'
                  : 'bg-slate-100 text-slate-600'
              }`}
              title="Whether this narrative came from the LLM gateway or the deterministic fallback"
            >
              {sourceLabel(detail.explanationSource)}
            </span>
          </div>
          <p className="leading-relaxed text-slate-700">{detail.explanation}</p>

          {detail.improvementSuggestions.length > 0 && (
            <div className="mt-5">
              <h3 className="mb-2 text-sm font-semibold text-slate-700">
                Improvement Suggestions
              </h3>
              <ul className="list-inside list-disc space-y-1 text-sm text-slate-600">
                {detail.improvementSuggestions.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-4 text-lg font-semibold text-slate-900">
            Feature Breakdown
          </h2>
          <FeatureBars contributions={detail.contributions} />
        </div>

        <div className="card">
          <h2 className="mb-4 text-lg font-semibold text-slate-900">
            Ask the AI
          </h2>
          <div className="mb-3 flex flex-wrap gap-2">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                className="btn-secondary px-3 py-1 text-xs"
                disabled={ask.isPending}
                onClick={() => void submitQuestion(q)}
              >
                {q}
              </button>
            ))}
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept={ACCEPTED_ATTACHMENT}
              className="hidden"
              onChange={(e) => void onAttachmentSelected(e.target.files?.[0])}
            />
            <button
              type="button"
              className="btn-secondary px-3 py-1 text-xs"
              disabled={ask.isPending}
              onClick={() => fileRef.current?.click()}
            >
              Attach PDF / image
            </button>
            {attachmentName && (
              <span className="flex items-center gap-2 text-xs text-slate-600">
                {attachmentName}
                <button
                  type="button"
                  className="text-brand-600 hover:underline"
                  onClick={clearAttachment}
                >
                  Remove
                </button>
              </span>
            )}
            <span className="text-xs text-slate-400">
              Optional — requires LLM gateway
            </span>
          </div>

          <div className="flex gap-2">
            <input
              className="input"
              placeholder="Ask a follow-up question…"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && question.trim().length >= 5) {
                  void submitQuestion(question);
                }
              }}
            />
            <button
              type="button"
              className="btn-primary"
              disabled={ask.isPending || question.trim().length < 5}
              onClick={() => void submitQuestion(question)}
            >
              {ask.isPending ? '…' : 'Ask'}
            </button>
          </div>

          {ask.isError && (
            <div className="mt-3">
              <ErrorBanner message={toErrorMessage(ask.error)} />
            </div>
          )}
          {answer && (
            <div className="mt-4 space-y-2 rounded-lg bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
              {answerSource && (
                <p className="text-xs font-medium text-slate-500">
                  {sourceLabel(answerSource)}
                </p>
              )}
              <p>{answer}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
