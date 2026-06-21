import type {
  AskQuestionResult,
  AssessmentDetail,
  SimulationInput,
  SimulationResult,
} from '@credit-scoring/shared-types';
import {
  assessmentRepository,
  type AssessmentRepository,
} from '../repositories/assessment.repository';
import { scoringService, type ScoringService } from '../scoring/scoring.service';
import { NotFoundError } from '../utils/errors';
import type { AskQuestionDto } from '../validators/assessment.validator';
import { applicantService, type ApplicantService } from './applicant.service';
import { llmService, type LlmService } from './llm.service';

export class AssessmentService {
  constructor(
    private readonly assessments: AssessmentRepository = assessmentRepository,
    private readonly applicants: ApplicantService = applicantService,
    private readonly scoring: ScoringService = scoringService,
    private readonly llm: LlmService = llmService,
  ) {}

  /**
   * Run the full pipeline for an applicant: score -> classify -> recommend ->
   * LLM explanation -> persist. Returns an enriched detail object.
   */
  async createForApplicant(
    userId: string,
    applicantId: number,
  ): Promise<AssessmentDetail> {
    const applicant = await this.applicants.getOrFail(userId, applicantId);
    const scoring = this.scoring.scoreFromApplicant(applicant);
    const explanation = await this.llm.explainDecision(applicant, scoring);

    const assessment = await this.assessments.create({
      applicantId,
      scoring,
      explanation: explanation.text,
      explanationSource: explanation.source,
    });

    return {
      ...assessment,
      applicant,
      features: scoring.features,
      contributions: scoring.contributions,
      improvementSuggestions: scoring.improvementSuggestions,
    };
  }

  /** Fetch a stored assessment and re-derive feature breakdown for the UI. */
  async getDetail(userId: string, id: number): Promise<AssessmentDetail> {
    const assessment = await this.assessments.findByIdForUser(userId, id);
    if (!assessment) {
      throw new NotFoundError(`Assessment ${id} not found`);
    }
    const applicant = await this.applicants.getOrFail(
      userId,
      assessment.applicantId,
    );
    const scoring = this.scoring.scoreFromApplicant(applicant);

    return {
      ...assessment,
      applicant,
      features: scoring.features,
      contributions: scoring.contributions,
      improvementSuggestions: scoring.improvementSuggestions,
    };
  }

  list(userId: string) {
    return this.assessments.findAllForUser(userId);
  }

  /** Answer a follow-up question scoped to the assessment's applicant. */
  async ask(
    userId: string,
    id: number,
    question: string,
    attachments?: {
      pdfBase64?: string;
      imageBase64?: string;
      imageMediaType?: AskQuestionDto['imageMediaType'];
    },
  ): Promise<AskQuestionResult> {
    const detail = await this.getDetail(userId, id);
    const scoring = this.scoring.scoreFromApplicant(detail.applicant);
    const result = await this.llm.answerQuestion(
      detail.applicant,
      scoring,
      question,
      attachments,
    );
    return { question, answer: result.text, source: result.source };
  }

  /** What-If simulation against an existing applicant's static attributes. */
  async simulate(
    userId: string,
    applicantId: number,
    overrides: SimulationInput,
  ): Promise<SimulationResult> {
    const applicant = await this.applicants.getOrFail(userId, applicantId);
    return this.scoring.simulate(applicant, overrides);
  }
}

export const assessmentService = new AssessmentService();
