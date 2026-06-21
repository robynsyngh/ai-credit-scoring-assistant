import type { Pool, ResultSetHeader } from 'mysql2/promise';
import type { Applicant } from '@credit-scoring/shared-types';
import { getPool } from '../config/database';
import type { ApplicantRow } from '../types/db';
import type { CreateApplicantDto } from '../validators/applicant.validator';
import { mapApplicant } from './mappers';

/**
 * Data access for applicants. Every method is scoped to a userId to enforce
 * tenant isolation at the lowest layer — no query can leak across users.
 */
export class ApplicantRepository {
  constructor(private readonly pool: Pool = getPool()) {}

  async create(
    userId: string,
    dto: CreateApplicantDto,
  ): Promise<Applicant> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO applicants
        (user_id, full_name, income_type, monthly_income, monthly_expenses,
         bill_payment_rate, loan_enquiries, avg_balance, existing_monthly_debt,
         transactions)
       VALUES
        (:userId, :fullName, :incomeType, :monthlyIncome, :monthlyExpenses,
         :billPaymentRate, :loanEnquiries, :avgBalance, :existingMonthlyDebt,
         :transactions)`,
      {
        userId,
        fullName: dto.fullName,
        incomeType: dto.incomeType,
        monthlyIncome: dto.monthlyIncome,
        monthlyExpenses: dto.monthlyExpenses,
        billPaymentRate: dto.billPaymentRate,
        loanEnquiries: dto.loanEnquiries,
        avgBalance: dto.avgBalance,
        existingMonthlyDebt: dto.existingMonthlyDebt,
        transactions:
          dto.transactions && dto.transactions.length
            ? JSON.stringify(dto.transactions)
            : null,
      },
    );
    const created = await this.findById(userId, result.insertId);
    if (!created) {
      throw new Error('Failed to load applicant after insert');
    }
    return created;
  }

  async findAll(userId: string): Promise<Applicant[]> {
    const [rows] = await this.pool.execute<ApplicantRow[]>(
      `SELECT * FROM applicants
       WHERE user_id = :userId
       ORDER BY created_at DESC`,
      { userId },
    );
    return rows.map(mapApplicant);
  }

  async findById(
    userId: string,
    id: number,
  ): Promise<Applicant | null> {
    const [rows] = await this.pool.execute<ApplicantRow[]>(
      `SELECT * FROM applicants
       WHERE id = :id AND user_id = :userId
       LIMIT 1`,
      { id, userId },
    );
    const row = rows[0];
    return row ? mapApplicant(row) : null;
  }
}

export const applicantRepository = new ApplicantRepository();
