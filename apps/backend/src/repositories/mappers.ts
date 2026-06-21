import type {
  Applicant,
  Assessment,
  ExplanationSource,
  IncomeType,
  MonthlyTransactionSummary,
  Recommendation,
  RiskGrade,
} from '@credit-scoring/shared-types';
import type { ApplicantRow, AssessmentRow } from '../types/db';

/** Defensively parse the transactions JSON column into a typed array. */
function parseTransactions(value: unknown): MonthlyTransactionSummary[] | undefined {
  if (value == null) return undefined;
  const raw = typeof value === 'string' ? safeJsonParse(value) : value;
  if (!Array.isArray(raw)) return undefined;
  const rows = raw
    .filter((r): r is Record<string, unknown> => typeof r === 'object' && r !== null)
    .map((r) => ({
      month: String(r.month ?? ''),
      inflow: Number(r.inflow ?? 0),
      outflow: Number(r.outflow ?? 0),
    }));
  return rows.length ? rows : undefined;
}

function safeJsonParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export function mapApplicant(row: ApplicantRow): Applicant {
  return {
    id: Number(row.id),
    userId: row.user_id,
    fullName: row.full_name,
    incomeType: row.income_type as IncomeType,
    monthlyIncome: Number(row.monthly_income),
    monthlyExpenses: Number(row.monthly_expenses),
    billPaymentRate: Number(row.bill_payment_rate),
    loanEnquiries: Number(row.loan_enquiries),
    avgBalance: Number(row.avg_balance),
    existingMonthlyDebt: Number(row.existing_monthly_debt ?? 0),
    transactions: parseTransactions(row.transactions),
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export function mapAssessment(row: AssessmentRow): Assessment {
  return {
    id: Number(row.id),
    applicantId: Number(row.applicant_id),
    creditScore: Number(row.credit_score),
    riskGrade: row.risk_grade as RiskGrade,
    recommendation: row.recommendation as Recommendation,
    explanation: row.explanation,
    explanationSource: (row.explanation_source ?? 'fallback') as ExplanationSource,
    createdAt: new Date(row.created_at).toISOString(),
  };
}
