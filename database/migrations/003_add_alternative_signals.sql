-- Alternative-data signals for thin-file scoring: existing debt obligations
-- and optional summarized bank transaction history (one row per month).
-- Idempotent: guarded so re-running the migration set is safe.
SET @col_debt := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'applicants'
    AND COLUMN_NAME = 'existing_monthly_debt'
);
SET @sql_debt := IF(
  @col_debt = 0,
  'ALTER TABLE applicants ADD COLUMN existing_monthly_debt DECIMAL(12, 2) NOT NULL DEFAULT 0 AFTER avg_balance',
  'SELECT 1'
);
PREPARE stmt_debt FROM @sql_debt;
EXECUTE stmt_debt;
DEALLOCATE PREPARE stmt_debt;

SET @col_tx := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'applicants'
    AND COLUMN_NAME = 'transactions'
);
SET @sql_tx := IF(
  @col_tx = 0,
  'ALTER TABLE applicants ADD COLUMN transactions JSON NULL AFTER existing_monthly_debt',
  'SELECT 1'
);
PREPARE stmt_tx FROM @sql_tx;
EXECUTE stmt_tx;
DEALLOCATE PREPARE stmt_tx;
