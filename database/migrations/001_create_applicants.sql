-- Applicants: raw financial + behavioral signals, scoped per user.
CREATE TABLE IF NOT EXISTS applicants (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id VARCHAR(100) NOT NULL,
  full_name VARCHAR(100) NOT NULL,
  income_type VARCHAR(50) NOT NULL,
  monthly_income DECIMAL(12, 2) NOT NULL DEFAULT 0,
  monthly_expenses DECIMAL(12, 2) NOT NULL DEFAULT 0,
  bill_payment_rate INT NOT NULL DEFAULT 0,
  loan_enquiries INT NOT NULL DEFAULT 0,
  avg_balance DECIMAL(12, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_applicants_user_id (user_id),
  INDEX idx_applicants_user_created (user_id, created_at)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;
