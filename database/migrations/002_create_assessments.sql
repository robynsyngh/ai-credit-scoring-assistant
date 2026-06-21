-- Assessments: scoring + AI explanation output for an applicant.
CREATE TABLE IF NOT EXISTS assessments (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  applicant_id BIGINT NOT NULL,
  credit_score INT NOT NULL,
  risk_grade VARCHAR(50) NOT NULL,
  recommendation VARCHAR(50) NOT NULL,
  explanation TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_assessments_applicant
    FOREIGN KEY (applicant_id) REFERENCES applicants (id)
    ON DELETE CASCADE,
  INDEX idx_assessments_applicant (applicant_id),
  INDEX idx_assessments_applicant_created (applicant_id, created_at)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;
