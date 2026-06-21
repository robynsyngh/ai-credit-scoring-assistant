import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import type { ApplicantInput, IncomeType } from '@credit-scoring/shared-types';
import { ErrorBanner } from '../components/States';
import { useCreateApplicant } from '../hooks/useApplicants';
import { useRunAssessment } from '../hooks/useAssessments';
import { toErrorMessage } from '../lib/api';
import { bindSafeNumberInput } from '../lib/boundedNumberInput';

const incomeTypes: IncomeType[] = [
  'SALARIED',
  'FREELANCE',
  'GIG',
  'SELF_EMPLOYED',
  'MERCHANT',
];

const requiredNumber = (label: string) =>
  z.number({
    required_error: `${label} is required`,
    invalid_type_error: `${label} is required`,
  });

const transactionSchema = z.object({
  month: z.string().trim().min(1, 'Month is required'),
  inflow: requiredNumber('Inflow').nonnegative('Inflow must be 0 or greater'),
  outflow: requiredNumber('Outflow').nonnegative('Outflow must be 0 or greater'),
});

const formSchema = z.object({
  fullName: z.string().trim().min(2, 'Name is required'),
  incomeType: z.enum(['SALARIED', 'FREELANCE', 'GIG', 'SELF_EMPLOYED', 'MERCHANT']),
  monthlyIncome: requiredNumber('Monthly income').nonnegative(
    'Monthly income must be 0 or greater',
  ),
  monthlyExpenses: requiredNumber('Monthly expenses').nonnegative(
    'Monthly expenses must be 0 or greater',
  ),
  billPaymentRate: requiredNumber('Bill payment rate')
    .int('Bill payment rate must be a whole number')
    .min(0, 'Bill payment rate must be between 0 and 100')
    .max(100, 'Bill payment rate must be between 0 and 100'),
  loanEnquiries: requiredNumber('Loan enquiries')
    .int('Loan enquiries must be a whole number')
    .min(0, 'Loan enquiries must be between 0 and 1000')
    .max(1000, 'Loan enquiries must be between 0 and 1000'),
  avgBalance: requiredNumber('Average balance').nonnegative(
    'Average balance must be 0 or greater',
  ),
  existingMonthlyDebt: requiredNumber('Existing monthly debt').nonnegative(
    'Existing monthly debt must be 0 or greater',
  ),
  transactions: z.array(transactionSchema).optional(),
});

type FormValues = z.infer<typeof formSchema>;

const fields: Array<{
  name: keyof Omit<FormValues, 'incomeType' | 'fullName' | 'transactions'>;
  label: string;
  placeholder: string;
  step?: string;
  min?: number;
  max?: number;
  integer?: boolean;
}> = [
  {
    name: 'monthlyIncome',
    label: 'Monthly Income',
    placeholder: 'e.g. 5000',
    step: '0.01',
    min: 0,
  },
  {
    name: 'monthlyExpenses',
    label: 'Monthly Expenses',
    placeholder: 'e.g. 2000',
    step: '0.01',
    min: 0,
  },
  {
    name: 'avgBalance',
    label: 'Average Balance',
    placeholder: 'e.g. 3000',
    step: '0.01',
    min: 0,
  },
  {
    name: 'existingMonthlyDebt',
    label: 'Existing Monthly Debt',
    placeholder: 'e.g. 500 (EMIs, card minimums)',
    step: '0.01',
    min: 0,
  },
  {
    name: 'billPaymentRate',
    label: 'Bill Payment Rate (%)',
    placeholder: '0–100',
    min: 0,
    max: 100,
    integer: true,
  },
  {
    name: 'loanEnquiries',
    label: 'Recent Loan Enquiries',
    placeholder: '0–1000',
    min: 0,
    max: 1000,
    integer: true,
  },
];

export function ApplicantForm() {
  const navigate = useNavigate();
  const createApplicant = useCreateApplicant();
  const runAssessment = useRunAssessment();

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    mode: 'onBlur',
    defaultValues: {
      fullName: '',
      incomeType: 'FREELANCE',
      transactions: [],
    },
  });

  const { fields: txnFields, append, remove } = useFieldArray({
    control,
    name: 'transactions',
  });

  const onSubmit = handleSubmit(async (values) => {
    const transactions =
      values.transactions && values.transactions.length >= 2
        ? values.transactions
        : undefined;
    const payload: ApplicantInput = { ...values, transactions };
    const applicant = await createApplicant.mutateAsync(payload);
    const assessment = await runAssessment.mutateAsync(applicant.id);
    navigate(`/assessments/${assessment.id}`);
  });

  const submitting = createApplicant.isPending || runAssessment.isPending;
  const error = createApplicant.error ?? runAssessment.error;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">New Applicant</h1>
        <p className="text-sm text-slate-500">
          Enter financial signals. We score and generate an assessment on save.
        </p>
      </div>

      {error && <ErrorBanner message={toErrorMessage(error)} />}

      <form onSubmit={onSubmit} className="card space-y-5">
        <div>
          <label className="label" htmlFor="fullName">
            Full Name
          </label>
          <input
            id="fullName"
            className="input"
            placeholder="e.g. Robin Singh"
            {...register('fullName')}
          />
          {errors.fullName && (
            <p className="error-text">{errors.fullName.message}</p>
          )}
        </div>

        <div>
          <label className="label" htmlFor="incomeType">
            Income Type
          </label>
          <select
            id="incomeType"
            className="input"
            {...register('incomeType')}
          >
            {incomeTypes.map((t) => (
              <option key={t} value={t}>
                {t.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {fields.map((field) => (
            <div key={field.name}>
              <label className="label" htmlFor={field.name}>
                {field.label}
              </label>
              <input
                id={field.name}
                type="number"
                step={field.step ?? (field.integer ? '1' : '0.01')}
                min={field.min}
                max={field.max}
                placeholder={field.placeholder}
                className="input"
                {...bindSafeNumberInput(register, field.name, {
                  integer: field.integer,
                })}
              />
              {errors[field.name] && (
                <p className="error-text">{errors[field.name]?.message}</p>
              )}
            </div>
          ))}
        </div>

        <div className="border-t border-slate-100 pt-4">
          <div className="flex items-center justify-between">
            <div>
              <label className="label mb-0">
                Bank Transaction Summary (optional)
              </label>
              <p className="text-xs text-slate-400">
                Add at least 2 months to unlock cash-flow stability and spending
                volatility signals.
              </p>
            </div>
            <button
              type="button"
              className="btn-secondary px-3 py-1 text-xs"
              onClick={() =>
                append({ month: '', inflow: Number.NaN, outflow: Number.NaN })
              }
            >
              + Add month
            </button>
          </div>

          {txnFields.length > 0 && (
            <div className="mt-3 space-y-2">
              <div className="grid grid-cols-12 gap-2 text-xs font-medium text-slate-500">
                <span className="col-span-4">Month</span>
                <span className="col-span-3">Inflow</span>
                <span className="col-span-3">Outflow</span>
                <span className="col-span-2" />
              </div>
              {txnFields.map((field, index) => (
                <div key={field.id} className="grid grid-cols-12 items-center gap-2">
                  <div className="col-span-4">
                    <input
                      className="input py-1.5"
                      placeholder="2026-06"
                      {...register(`transactions.${index}.month` as const)}
                    />
                    {errors.transactions?.[index]?.month && (
                      <p className="error-text mt-1 text-xs">
                        {errors.transactions[index]?.month?.message}
                      </p>
                    )}
                  </div>
                  <div className="col-span-3">
                    <input
                      className="input py-1.5"
                      type="number"
                      step="0.01"
                      min={0}
                      placeholder="≥ 0"
                      {...bindSafeNumberInput(
                        register,
                        `transactions.${index}.inflow`,
                      )}
                    />
                    {errors.transactions?.[index]?.inflow && (
                      <p className="error-text mt-1 text-xs">
                        {errors.transactions[index]?.inflow?.message}
                      </p>
                    )}
                  </div>
                  <div className="col-span-3">
                    <input
                      className="input py-1.5"
                      type="number"
                      step="0.01"
                      min={0}
                      placeholder="≥ 0"
                      {...bindSafeNumberInput(
                        register,
                        `transactions.${index}.outflow`,
                      )}
                    />
                    {errors.transactions?.[index]?.outflow && (
                      <p className="error-text mt-1 text-xs">
                        {errors.transactions[index]?.outflow?.message}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn-secondary col-span-2 py-1.5 text-xs"
                    onClick={() => remove(index)}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => navigate('/')}
          >
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Saving & scoring…' : 'Create & Assess'}
          </button>
        </div>
      </form>
    </div>
  );
}
