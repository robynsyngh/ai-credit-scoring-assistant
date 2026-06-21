-- Optional raw SQL seed. The recommended path is `npm run db:seed` which also
-- generates assessments + AI explanations via the scoring pipeline.
INSERT INTO applicants
  (user_id, full_name, income_type, monthly_income, monthly_expenses,
   bill_payment_rate, loan_enquiries, avg_balance, existing_monthly_debt,
   transactions)
VALUES
  ('demo-user-1', 'Aisha Khan', 'FREELANCE', 5200.00, 2100.00, 96, 0, 8200.00, 300.00,
   '[{"month":"2026-04","inflow":5100,"outflow":2050},{"month":"2026-05","inflow":5300,"outflow":2150},{"month":"2026-06","inflow":5200,"outflow":2100}]'),
  ('demo-user-1', 'Marcus Lee', 'GIG', 3000.00, 2600.00, 70, 3, 1200.00, 600.00, NULL),
  ('demo-user-1', 'Priya Nair', 'MERCHANT', 4000.00, 3700.00, 45, 5, 300.00, 900.00, NULL),
  ('demo-user-2', 'Diego Santos', 'SELF_EMPLOYED', 6800.00, 2500.00, 88, 1, 5400.00, 1200.00, NULL);
