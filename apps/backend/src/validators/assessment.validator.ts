import { z } from 'zod';

const imageMediaTypeSchema = z.enum([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
]);

/** ~5 MB decoded payload; base64 expands ~4/3×. */
const MAX_ATTACHMENT_BASE64_LENGTH = 7_000_000;

export const askQuestionSchema = z
  .object({
    question: z.string().trim().min(5).max(500),
    pdfBase64: z.string().trim().min(1).max(MAX_ATTACHMENT_BASE64_LENGTH).optional(),
    imageBase64: z.string().trim().min(1).max(MAX_ATTACHMENT_BASE64_LENGTH).optional(),
    imageMediaType: imageMediaTypeSchema.optional(),
  })
  .refine((data) => !(data.pdfBase64 && data.imageBase64), {
    message: 'Provide either pdfBase64 or imageBase64, not both',
  });

export const simulationSchema = z.object({
  monthlyIncome: z.coerce.number().nonnegative().max(100_000_000),
  monthlyExpenses: z.coerce.number().nonnegative().max(100_000_000),
  avgBalance: z.coerce.number().nonnegative().max(100_000_000),
  billPaymentRate: z.coerce.number().int().min(0).max(100),
  existingMonthlyDebt: z.coerce
    .number()
    .nonnegative()
    .max(100_000_000)
    .default(0),
});

export type AskQuestionDto = z.infer<typeof askQuestionSchema>;
export type SimulationDto = z.infer<typeof simulationSchema>;
