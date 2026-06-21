import type { RowDataPacket } from 'mysql2';

/** Raw applicants table row as returned by MySQL. */
export interface ApplicantRow extends RowDataPacket {
  id: number;
  user_id: string;
  full_name: string;
  income_type: string;
  monthly_income: number;
  monthly_expenses: number;
  bill_payment_rate: number;
  loan_enquiries: number;
  avg_balance: number;
  existing_monthly_debt: number;
  /** JSON column; mysql2 returns parsed JSON (array) or null. */
  transactions: unknown;
  created_at: Date;
}

/** Raw assessments table row as returned by MySQL. */
export interface AssessmentRow extends RowDataPacket {
  id: number;
  applicant_id: number;
  credit_score: number;
  risk_grade: string;
  recommendation: string;
  explanation: string;
  explanation_source: string;
  created_at: Date;
}
