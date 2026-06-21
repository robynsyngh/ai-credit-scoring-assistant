/**
 * Shared domain types used across the backend, frontend, and scoring-rules
 * packages. Keeping a single source of truth prevents drift between the API
 * contract and the UI.
 */
export type IncomeType = 'SALARIED' | 'FREELANCE' | 'GIG' | 'SELF_EMPLOYED' | 'MERCHANT';
export type RiskGrade = 'LOW_RISK' | 'MEDIUM_RISK' | 'MANUAL_REVIEW' | 'HIGH_RISK';
export type Recommendation = 'APPROVE' | 'REFER_TO_UNDERWRITER' | 'REJECT';
/**
 * A single month of simulated/summarized bank activity. Multiple months let
 * the engine derive cash-flow stability and spending volatility — the kind of
 * alternative-data signals that matter most for thin-file customers.
 */
export interface MonthlyTransactionSummary {
    /** ISO month label, e.g. "2026-06". */
    month: string;
    /** Total money in for the month (salary, payouts, transfers in). */
    inflow: number;
    /** Total money out for the month (spending, transfers out). */
    outflow: number;
}
/** Raw applicant financial + behavioral signals. */
export interface ApplicantInput {
    fullName: string;
    incomeType: IncomeType;
    monthlyIncome: number;
    monthlyExpenses: number;
    /** Percentage of bills paid on time, 0-100. */
    billPaymentRate: number;
    /** Number of recent loan enquiries. */
    loanEnquiries: number;
    avgBalance: number;
    /** Existing recurring debt obligations per month (EMIs, card minimums). */
    existingMonthlyDebt: number;
    /** Optional summarized bank statement, one row per month. */
    transactions?: MonthlyTransactionSummary[];
}
/** Applicant as persisted in the database. */
export interface Applicant extends ApplicantInput {
    id: number;
    userId: string;
    createdAt: string;
}
/**
 * Engineered features the scoring engine derives. The first six are always
 * available from the core profile; `cashFlowStability` and `spendingVolatility`
 * are only present when bank transaction summaries are supplied (otherwise the
 * engine omits them and renormalizes the remaining weights).
 */
export interface ScoringFeatures {
    incomeStability: number;
    expenseRatio: number;
    paymentDiscipline: number;
    avgBalanceHealth: number;
    loanInquiryRisk: number;
    debtBurden: number;
    cashFlowStability?: number;
    spendingVolatility?: number;
}
/** A single contribution line item for explainability. */
export interface FeatureContribution {
    feature: keyof ScoringFeatures;
    label: string;
    rawValue: number;
    normalizedScore: number;
    weight: number;
    weightedScore: number;
    insight: string;
}
/** Full result returned by the scoring engine. */
export interface ScoringResult {
    creditScore: number;
    riskGrade: RiskGrade;
    recommendation: Recommendation;
    features: ScoringFeatures;
    contributions: FeatureContribution[];
    improvementSuggestions: string[];
}
/** Assessment as persisted in the database. */
export interface Assessment {
    id: number;
    applicantId: number;
    creditScore: number;
    riskGrade: RiskGrade;
    recommendation: Recommendation;
    explanation: string;
    createdAt: string;
}
/** Assessment enriched with applicant + computed features for the UI. */
export interface AssessmentDetail extends Assessment {
    applicant: Applicant;
    features: ScoringFeatures;
    contributions: FeatureContribution[];
    improvementSuggestions: string[];
}
/** What-If simulator request body. */
export interface SimulationInput {
    monthlyIncome: number;
    monthlyExpenses: number;
    avgBalance: number;
    billPaymentRate: number;
    existingMonthlyDebt: number;
}
/** What-If simulator response. */
export interface SimulationResult {
    creditScore: number;
    riskGrade: RiskGrade;
    recommendation: Recommendation;
    features: ScoringFeatures;
}
/** AI follow-up question request. */
export interface AskQuestionInput {
    question: string;
}
export interface AskQuestionResult {
    question: string;
    answer: string;
}
/** Standard API error envelope. */
export interface ApiError {
    error: {
        message: string;
        code: string;
        details?: unknown;
    };
}
/** Aggregated lending outcomes for a single applicant segment. */
export interface FairnessSegmentStat {
    segment: string;
    total: number;
    approvals: number;
    referrals: number;
    rejections: number;
    approvalRate: number;
    avgCreditScore: number;
}
/**
 * Bias/fairness report comparing approval rates across applicant segments
 * (currently income type) using the four-fifths (80%) rule as a screening
 * heuristic for potential disparate impact.
 */
export interface FairnessReport {
    groupBy: 'incomeType';
    sampleSize: number;
    segments: FairnessSegmentStat[];
    referenceSegment: string | null;
    maxApprovalRate: number;
    fourFifthsThreshold: number;
    flaggedSegments: string[];
    disparateImpact: boolean;
    notes: string[];
}
export declare const RISK_THRESHOLDS: {
    readonly LOW_RISK: 80;
    readonly MEDIUM_RISK: 60;
    readonly MANUAL_REVIEW: 40;
};
/** Minimum applicants per segment before a fairness comparison is meaningful. */
export declare const FAIRNESS_MIN_SEGMENT_SIZE = 3;
/** Four-fifths (80%) rule ratio used to flag potential disparate impact. */
export declare const FOUR_FIFTHS_RATIO = 0.8;
//# sourceMappingURL=index.d.ts.map