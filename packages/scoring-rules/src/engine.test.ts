import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scoreApplicant } from './engine.js';
import type { FeatureInput } from './features.js';

const baseInput: FeatureInput = {
  incomeType: 'SALARIED',
  monthlyIncome: 6000,
  monthlyExpenses: 2000,
  billPaymentRate: 98,
  loanEnquiries: 0,
  avgBalance: 9000,
  existingMonthlyDebt: 0,
};

test('strong applicant scores low risk and is approved', () => {
  const result = scoreApplicant(baseInput);
  assert.ok(result.creditScore >= 80, `expected >=80, got ${result.creditScore}`);
  assert.equal(result.riskGrade, 'LOW_RISK');
  assert.equal(result.recommendation, 'APPROVE');
});

test('weak applicant scores high risk and is rejected', () => {
  const result = scoreApplicant({
    incomeType: 'GIG',
    monthlyIncome: 2000,
    monthlyExpenses: 1950,
    billPaymentRate: 30,
    loanEnquiries: 6,
    avgBalance: 100,
    existingMonthlyDebt: 600,
  });
  assert.ok(result.creditScore < 40, `expected <40, got ${result.creditScore}`);
  assert.equal(result.riskGrade, 'HIGH_RISK');
  assert.equal(result.recommendation, 'REJECT');
});

test('score is bounded between 0 and 100', () => {
  const result = scoreApplicant({
    incomeType: 'GIG',
    monthlyIncome: 0,
    monthlyExpenses: 5000,
    billPaymentRate: 0,
    loanEnquiries: 50,
    avgBalance: 0,
    existingMonthlyDebt: 9000,
  });
  assert.ok(result.creditScore >= 0 && result.creditScore <= 100);
});

test('engine is deterministic', () => {
  const a = scoreApplicant(baseInput);
  const b = scoreApplicant(baseInput);
  assert.deepEqual(a, b);
});

test('weak features produce improvement suggestions', () => {
  const result = scoreApplicant({
    incomeType: 'FREELANCE',
    monthlyIncome: 3000,
    monthlyExpenses: 2700,
    billPaymentRate: 55,
    loanEnquiries: 3,
    avgBalance: 500,
    existingMonthlyDebt: 0,
  });
  assert.ok(result.improvementSuggestions.length > 0);
});

test('without transaction data only six features contribute', () => {
  const result = scoreApplicant(baseInput);
  assert.equal(result.contributions.length, 6);
  assert.equal(result.features.cashFlowStability, undefined);
  assert.equal(result.features.spendingVolatility, undefined);
  // Renormalized weights of available features must sum to ~1.0.
  const weightSum = result.contributions.reduce((s, c) => s + c.weight, 0);
  assert.ok(Math.abs(weightSum - 1) < 0.02, `weights summed to ${weightSum}`);
});

test('transaction data adds cash-flow + volatility features', () => {
  const result = scoreApplicant({
    ...baseInput,
    transactions: [
      { month: '2026-04', inflow: 6000, outflow: 2000 },
      { month: '2026-05', inflow: 6100, outflow: 2050 },
      { month: '2026-06', inflow: 5950, outflow: 1980 },
    ],
  });
  assert.equal(result.contributions.length, 8);
  assert.ok(typeof result.features.cashFlowStability === 'number');
  assert.ok(typeof result.features.spendingVolatility === 'number');
  // Very steady inflows/outflows => high stability scores.
  assert.ok((result.features.cashFlowStability ?? 0) >= 85);
  assert.ok((result.features.spendingVolatility ?? 0) >= 85);
});

test('erratic inflows lower cash-flow stability vs steady inflows', () => {
  const steady = scoreApplicant({
    ...baseInput,
    transactions: [
      { month: '2026-04', inflow: 6000, outflow: 2000 },
      { month: '2026-05', inflow: 6000, outflow: 2000 },
      { month: '2026-06', inflow: 6000, outflow: 2000 },
    ],
  });
  const erratic = scoreApplicant({
    ...baseInput,
    transactions: [
      { month: '2026-04', inflow: 1000, outflow: 2000 },
      { month: '2026-05', inflow: 11000, outflow: 200 },
      { month: '2026-06', inflow: 3000, outflow: 5000 },
    ],
  });
  assert.ok(
    (steady.features.cashFlowStability ?? 0) >
      (erratic.features.cashFlowStability ?? 0),
  );
});

test('high debt burden lowers the score', () => {
  const noDebt = scoreApplicant(baseInput);
  const highDebt = scoreApplicant({ ...baseInput, existingMonthlyDebt: 3000 });
  assert.ok(highDebt.creditScore < noDebt.creditScore);
});

test('single month of transactions is treated as insufficient', () => {
  const result = scoreApplicant({
    ...baseInput,
    transactions: [{ month: '2026-06', inflow: 6000, outflow: 2000 }],
  });
  assert.equal(result.contributions.length, 6);
  assert.equal(result.features.cashFlowStability, undefined);
});
