import type { Request, Response } from 'express';
import {
  applicantService,
  type ApplicantService,
} from '../services/applicant.service';
import type { CreateApplicantDto } from '../validators/applicant.validator';

export class ApplicantController {
  constructor(
    private readonly service: ApplicantService = applicantService,
  ) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const dto = req.body as CreateApplicantDto;
    const applicant = await this.service.create(req.userId, dto);
    res.status(201).json(applicant);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const applicants = await this.service.list(req.userId);
    res.json(applicants);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params as unknown as { id: number };
    const applicant = await this.service.getOrFail(req.userId, id);
    res.json(applicant);
  };
}

export const applicantController = new ApplicantController();
