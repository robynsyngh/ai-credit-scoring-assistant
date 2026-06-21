import type { Request, Response } from 'express';
import type {
  AskQuestionDto,
  SimulationDto,
} from '../validators/assessment.validator';
import {
  assessmentService,
  type AssessmentService,
} from '../services/assessment.service';
import {
  fairnessService,
  type FairnessService,
} from '../services/fairness.service';
import { generateCreditReport } from '../utils/pdf';

export class AssessmentController {
  constructor(
    private readonly service: AssessmentService = assessmentService,
    private readonly fairnessSvc: FairnessService = fairnessService,
  ) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const { applicantId } = req.params as unknown as { applicantId: number };
    const detail = await this.service.createForApplicant(
      req.userId,
      applicantId,
    );
    res.status(201).json(detail);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params as unknown as { id: number };
    const detail = await this.service.getDetail(req.userId, id);
    res.json(detail);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const assessments = await this.service.list(req.userId);
    res.json(assessments);
  };

  fairness = async (req: Request, res: Response): Promise<void> => {
    const report = await this.fairnessSvc.report(req.userId);
    res.json(report);
  };

  ask = async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params as unknown as { id: number };
    const body = req.body as AskQuestionDto;
    const { question, pdfBase64, imageBase64, imageMediaType } = body;
    const result = await this.service.ask(req.userId, id, question, {
      pdfBase64,
      imageBase64,
      imageMediaType,
    });
    res.json(result);
  };

  simulate = async (req: Request, res: Response): Promise<void> => {
    const { applicantId } = req.params as unknown as { applicantId: number };
    const overrides = req.body as SimulationDto;
    const result = await this.service.simulate(
      req.userId,
      applicantId,
      overrides,
    );
    res.json(result);
  };

  downloadReport = async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params as unknown as { id: number };
    const detail = await this.service.getDetail(req.userId, id);
    const pdf = await generateCreditReport(detail);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="credit-report-${detail.id}.pdf"`,
    );
    res.send(pdf);
  };
}

export const assessmentController = new AssessmentController();
