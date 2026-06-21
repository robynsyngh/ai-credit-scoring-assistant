import type { Applicant } from '@credit-scoring/shared-types';
import {
  applicantRepository,
  type ApplicantRepository,
} from '../repositories/applicant.repository';
import { NotFoundError } from '../utils/errors';
import type { CreateApplicantDto } from '../validators/applicant.validator';

export class ApplicantService {
  constructor(
    private readonly applicants: ApplicantRepository = applicantRepository,
  ) {}

  create(userId: string, dto: CreateApplicantDto): Promise<Applicant> {
    return this.applicants.create(userId, dto);
  }

  list(userId: string): Promise<Applicant[]> {
    return this.applicants.findAll(userId);
  }

  async getOrFail(userId: string, id: number): Promise<Applicant> {
    const applicant = await this.applicants.findById(userId, id);
    if (!applicant) {
      throw new NotFoundError(`Applicant ${id} not found`);
    }
    return applicant;
  }
}

export const applicantService = new ApplicantService();
