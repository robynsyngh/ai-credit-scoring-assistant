import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { Assessment, ExplanationSource, ScoringResult } from '@credit-scoring/shared-types';
import { getPool } from '../config/database';
import type { AssessmentRow } from '../types/db';
import { mapAssessment } from './mappers';

interface CreateAssessmentArgs {
  applicantId: number;
  scoring: ScoringResult;
  explanation: string;
  explanationSource: ExplanationSource;
}

/** One row per applicant: their income type and latest lending outcome. */
export interface SegmentOutcomeRow extends RowDataPacket {
  income_type: string;
  recommendation: string;
  credit_score: number;
}

/**
 * Data access for assessments. Reads are joined against applicants and scoped
 * by user_id so a user can only ever read assessments for their own applicants.
 */
export class AssessmentRepository {
  constructor(private readonly pool: Pool = getPool()) {}

  async create(args: CreateAssessmentArgs): Promise<Assessment> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO assessments
        (applicant_id, credit_score, risk_grade, recommendation, explanation, explanation_source)
       VALUES
        (:applicantId, :creditScore, :riskGrade, :recommendation, :explanation, :explanationSource)`,
      {
        applicantId: args.applicantId,
        creditScore: args.scoring.creditScore,
        riskGrade: args.scoring.riskGrade,
        recommendation: args.scoring.recommendation,
        explanation: args.explanation,
        explanationSource: args.explanationSource,
      },
    );
    const created = await this.findByIdRaw(result.insertId);
    if (!created) {
      throw new Error('Failed to load assessment after insert');
    }
    return created;
  }

  /** Scoped read: assessment must belong to an applicant owned by userId. */
  async findByIdForUser(
    userId: string,
    id: number,
  ): Promise<Assessment | null> {
    const [rows] = await this.pool.execute<AssessmentRow[]>(
      `SELECT a.* FROM assessments a
       INNER JOIN applicants ap ON ap.id = a.applicant_id
       WHERE a.id = :id AND ap.user_id = :userId
       LIMIT 1`,
      { id, userId },
    );
    const row = rows[0];
    return row ? mapAssessment(row) : null;
  }

  async findLatestForApplicant(
    userId: string,
    applicantId: number,
  ): Promise<Assessment | null> {
    const [rows] = await this.pool.execute<AssessmentRow[]>(
      `SELECT a.* FROM assessments a
       INNER JOIN applicants ap ON ap.id = a.applicant_id
       WHERE a.applicant_id = :applicantId AND ap.user_id = :userId
       ORDER BY a.created_at DESC
       LIMIT 1`,
      { applicantId, userId },
    );
    const row = rows[0];
    return row ? mapAssessment(row) : null;
  }

  async findAllForUser(userId: string): Promise<Assessment[]> {
    const [rows] = await this.pool.execute<AssessmentRow[]>(
      `SELECT a.* FROM assessments a
       INNER JOIN applicants ap ON ap.id = a.applicant_id
       WHERE ap.user_id = :userId
       ORDER BY a.created_at DESC`,
      { userId },
    );
    return rows.map(mapAssessment);
  }

  /**
   * Latest assessment outcome per applicant, joined with the applicant's
   * income type. Used for segment-level fairness analysis. Scoped by user so
   * one tenant's fairness report never includes another tenant's applicants.
   */
  async segmentOutcomesForUser(userId: string): Promise<SegmentOutcomeRow[]> {
    const [rows] = await this.pool.execute<SegmentOutcomeRow[]>(
      `SELECT ap.income_type, a.recommendation, a.credit_score
       FROM assessments a
       INNER JOIN applicants ap ON ap.id = a.applicant_id
       INNER JOIN (
         SELECT applicant_id, MAX(id) AS max_id
         FROM assessments
         GROUP BY applicant_id
       ) latest ON latest.max_id = a.id
       WHERE ap.user_id = :userId`,
      { userId },
    );
    return rows;
  }

  private async findByIdRaw(id: number): Promise<Assessment | null> {
    const [rows] = await this.pool.execute<AssessmentRow[]>(
      `SELECT * FROM assessments WHERE id = :id LIMIT 1`,
      { id },
    );
    const row = rows[0];
    return row ? mapAssessment(row) : null;
  }
}

export const assessmentRepository = new AssessmentRepository();
