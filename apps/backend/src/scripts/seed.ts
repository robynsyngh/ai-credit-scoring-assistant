import { closePool, getPool } from '../config/database';
import { assessmentRepository } from '../repositories/assessment.repository';
import { applicantService } from '../services/applicant.service';
import { buildLocalExplanation } from '../services/llm.service';
import { scoringService } from '../scoring/scoring.service';
import { logger } from '../utils/logger';
import type { CreateApplicantDto } from '../validators/applicant.validator';

interface SeedApplicant extends CreateApplicantDto {
  userId: string;
}

const SEED_APPLICANTS: SeedApplicant[] = [
  // --- demo-user-1: enough applicants per income type for fairness analysis ---
  {
    userId: 'demo-user-1',
    fullName: 'Aisha Khan',
    incomeType: 'FREELANCE',
    monthlyIncome: 5200,
    monthlyExpenses: 2100,
    billPaymentRate: 96,
    loanEnquiries: 0,
    avgBalance: 8200,
    existingMonthlyDebt: 300,
    transactions: [
      { month: '2026-03', inflow: 5100, outflow: 2050 },
      { month: '2026-04', inflow: 5300, outflow: 2150 },
      { month: '2026-05', inflow: 5200, outflow: 2100 },
      { month: '2026-06', inflow: 5250, outflow: 2080 },
    ],
  },
  {
    userId: 'demo-user-1',
    fullName: 'Liam Walker',
    incomeType: 'FREELANCE',
    monthlyIncome: 4200,
    monthlyExpenses: 2600,
    billPaymentRate: 80,
    loanEnquiries: 1,
    avgBalance: 3000,
    existingMonthlyDebt: 500,
  },
  {
    userId: 'demo-user-1',
    fullName: 'Sofia Rossi',
    incomeType: 'FREELANCE',
    monthlyIncome: 3600,
    monthlyExpenses: 3000,
    billPaymentRate: 62,
    loanEnquiries: 2,
    avgBalance: 1100,
    existingMonthlyDebt: 700,
  },
  {
    userId: 'demo-user-1',
    fullName: 'Marcus Lee',
    incomeType: 'GIG',
    monthlyIncome: 3000,
    monthlyExpenses: 2600,
    billPaymentRate: 70,
    loanEnquiries: 3,
    avgBalance: 1200,
    existingMonthlyDebt: 600,
    transactions: [
      { month: '2026-03', inflow: 1800, outflow: 2400 },
      { month: '2026-04', inflow: 4200, outflow: 1900 },
      { month: '2026-05', inflow: 2600, outflow: 3100 },
      { month: '2026-06', inflow: 3400, outflow: 2200 },
    ],
  },
  {
    userId: 'demo-user-1',
    fullName: 'Tariq Aziz',
    incomeType: 'GIG',
    monthlyIncome: 2800,
    monthlyExpenses: 2500,
    billPaymentRate: 55,
    loanEnquiries: 4,
    avgBalance: 600,
    existingMonthlyDebt: 500,
  },
  {
    userId: 'demo-user-1',
    fullName: 'Grace Owusu',
    incomeType: 'GIG',
    monthlyIncome: 3200,
    monthlyExpenses: 2900,
    billPaymentRate: 60,
    loanEnquiries: 5,
    avgBalance: 800,
    existingMonthlyDebt: 450,
  },
  {
    userId: 'demo-user-1',
    fullName: 'Nadia Petrova',
    incomeType: 'SALARIED',
    monthlyIncome: 6500,
    monthlyExpenses: 2400,
    billPaymentRate: 99,
    loanEnquiries: 0,
    avgBalance: 12000,
    existingMonthlyDebt: 400,
  },
  {
    userId: 'demo-user-1',
    fullName: 'Kenji Tanaka',
    incomeType: 'SALARIED',
    monthlyIncome: 5800,
    monthlyExpenses: 2300,
    billPaymentRate: 95,
    loanEnquiries: 1,
    avgBalance: 9000,
    existingMonthlyDebt: 800,
  },
  {
    userId: 'demo-user-1',
    fullName: 'Priya Nair',
    incomeType: 'MERCHANT',
    monthlyIncome: 4000,
    monthlyExpenses: 3700,
    billPaymentRate: 45,
    loanEnquiries: 5,
    avgBalance: 300,
    existingMonthlyDebt: 900,
  },
  // --- demo-user-2: isolated tenant, separate dataset ---
  {
    userId: 'demo-user-2',
    fullName: 'Diego Santos',
    incomeType: 'SELF_EMPLOYED',
    monthlyIncome: 6800,
    monthlyExpenses: 2500,
    billPaymentRate: 88,
    loanEnquiries: 1,
    avgBalance: 5400,
    existingMonthlyDebt: 1200,
  },
];

async function seed(): Promise<void> {
  // Ensure a clean slate so the seed is repeatable.
  const pool = getPool();
  await pool.query('DELETE FROM assessments');
  await pool.query('DELETE FROM applicants');
  await pool.query('ALTER TABLE applicants AUTO_INCREMENT = 1');
  await pool.query('ALTER TABLE assessments AUTO_INCREMENT = 1');

  for (const seedApplicant of SEED_APPLICANTS) {
    const { userId, ...dto } = seedApplicant;
    const applicant = await applicantService.create(userId, dto);
    const scoring = scoringService.scoreFromApplicant(applicant);
    const assessment = await assessmentRepository.create({
      applicantId: applicant.id,
      scoring,
      explanation: buildLocalExplanation(applicant, scoring),
      explanationSource: 'fallback',
    });
    logger.info(
      `Seeded ${applicant.fullName} (user=${userId}) -> score ${assessment.creditScore} (${assessment.riskGrade})`,
    );
  }

  logger.info(`Seed complete: ${SEED_APPLICANTS.length} applicants.`);
}

seed()
  .then(() => closePool())
  .then(() => process.exit(0))
  .catch(async (err) => {
    logger.error('Seed failed', {
      message: err instanceof Error ? err.message : String(err),
    });
    await closePool();
    process.exit(1);
  });
