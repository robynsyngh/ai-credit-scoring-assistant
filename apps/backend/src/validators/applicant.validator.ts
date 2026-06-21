import { z } from 'zod';

export const incomeTypeSchema = z.enum([
  'SALARIED',
  'FREELANCE',
  'GIG',
  'SELF_EMPLOYED',
  'MERCHANT',
]);

export const transactionSummarySchema = z.object({
  month: z.string().trim().min(1).max(20),
  inflow: z.coerce.number().nonnegative().max(100_000_000),
  outflow: z.coerce.number().nonnegative().max(100_000_000),
});

export const createApplicantSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  incomeType: incomeTypeSchema,
  monthlyIncome: z.coerce.number().nonnegative().max(100_000_000),
  monthlyExpenses: z.coerce.number().nonnegative().max(100_000_000),
  billPaymentRate: z.coerce.number().int().min(0).max(100),
  loanEnquiries: z.coerce.number().int().min(0).max(1000),
  avgBalance: z.coerce.number().nonnegative().max(100_000_000),
  existingMonthlyDebt: z.coerce
    .number()
    .nonnegative()
    .max(100_000_000)
    .default(0),
  transactions: z.array(transactionSummarySchema).max(24).optional(),
});

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const applicantIdParamSchema = z.object({
  applicantId: z.coerce.number().int().positive(),
});

export type CreateApplicantDto = z.infer<typeof createApplicantSchema>;
