import {
  FAIRNESS_MIN_SEGMENT_SIZE,
  FOUR_FIFTHS_RATIO,
  type FairnessReport,
  type FairnessSegmentStat,
} from '@credit-scoring/shared-types';
import {
  assessmentRepository,
  type AssessmentRepository,
  type SegmentOutcomeRow,
} from '../repositories/assessment.repository';

/**
 * Computes a bias/fairness screening report across applicant segments
 * (currently income type). It applies the four-fifths (80%) rule, a widely
 * used disparate-impact heuristic: if any segment's approval rate falls below
 * 80% of the best-performing segment's rate, it is flagged for human review.
 *
 * This is a monitoring aid, NOT an automated remediation. It deliberately
 * surfaces — rather than silently corrects — disparities so a human can decide.
 */
export class FairnessService {
  constructor(
    private readonly assessments: AssessmentRepository = assessmentRepository,
  ) {}

  async report(userId: string): Promise<FairnessReport> {
    const rows = await this.assessments.segmentOutcomesForUser(userId);
    return buildFairnessReport(rows);
  }
}

function humanizeSegment(value: string): string {
  return value
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function buildFairnessReport(
  rows: SegmentOutcomeRow[],
): FairnessReport {
  const bySegment = new Map<string, SegmentOutcomeRow[]>();
  for (const row of rows) {
    const key = row.income_type;
    const list = bySegment.get(key) ?? [];
    list.push(row);
    bySegment.set(key, list);
  }

  const segments: FairnessSegmentStat[] = [...bySegment.entries()]
    .map(([segment, list]) => {
      const total = list.length;
      const approvals = list.filter((r) => r.recommendation === 'APPROVE').length;
      const referrals = list.filter(
        (r) => r.recommendation === 'REFER_TO_UNDERWRITER',
      ).length;
      const rejections = list.filter((r) => r.recommendation === 'REJECT').length;
      const avgCreditScore =
        total > 0
          ? Math.round(
              list.reduce((s, r) => s + Number(r.credit_score), 0) / total,
            )
          : 0;
      return {
        segment: humanizeSegment(segment),
        total,
        approvals,
        referrals,
        rejections,
        approvalRate: total > 0 ? Math.round((approvals / total) * 1000) / 1000 : 0,
        avgCreditScore,
      };
    })
    .sort((a, b) => b.approvalRate - a.approvalRate);

  const sampleSize = rows.length;
  const notes: string[] = [];

  // Only segments with a meaningful sample are eligible for comparison.
  const comparable = segments.filter((s) => s.total >= FAIRNESS_MIN_SEGMENT_SIZE);
  const smallSegments = segments.filter((s) => s.total < FAIRNESS_MIN_SEGMENT_SIZE);
  if (smallSegments.length) {
    notes.push(
      `Segments with fewer than ${FAIRNESS_MIN_SEGMENT_SIZE} applicants are excluded from the four-fifths comparison: ${smallSegments
        .map((s) => s.segment)
        .join(', ')}.`,
    );
  }

  const maxApprovalRate = comparable.length
    ? Math.max(...comparable.map((s) => s.approvalRate))
    : 0;
  const referenceSegment =
    comparable.find((s) => s.approvalRate === maxApprovalRate)?.segment ?? null;
  const fourFifthsThreshold = Math.round(maxApprovalRate * FOUR_FIFTHS_RATIO * 1000) / 1000;

  const flaggedSegments = comparable
    .filter((s) => s.approvalRate < fourFifthsThreshold)
    .map((s) => s.segment);

  const disparateImpact = flaggedSegments.length > 0;

  if (!comparable.length) {
    notes.push(
      'Not enough data for a fairness comparison yet. Add more assessments across income types.',
    );
  } else if (disparateImpact) {
    notes.push(
      `Potential disparate impact: ${flaggedSegments.join(', ')} fall below 80% of the ${referenceSegment} approval rate. Recommend human review of scoring inputs for these segments.`,
    );
  } else {
    notes.push(
      'No segment falls below the four-fifths threshold. No disparate impact detected in the current sample.',
    );
  }

  return {
    groupBy: 'incomeType',
    sampleSize,
    segments,
    referenceSegment,
    maxApprovalRate,
    fourFifthsThreshold,
    flaggedSegments,
    disparateImpact,
    notes,
  };
}

export const fairnessService = new FairnessService();
