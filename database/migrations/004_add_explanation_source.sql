-- Persist whether the assessment explanation came from the LLM gateway or the
-- deterministic local fallback (audit trail for underwriter review).
SET @col_source := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'assessments'
    AND COLUMN_NAME = 'explanation_source'
);
SET @sql_source := IF(
  @col_source = 0,
  "ALTER TABLE assessments ADD COLUMN explanation_source VARCHAR(20) NOT NULL DEFAULT 'fallback' AFTER explanation",
  'SELECT 1'
);
PREPARE stmt_source FROM @sql_source;
EXECUTE stmt_source;
DEALLOCATE PREPARE stmt_source;
