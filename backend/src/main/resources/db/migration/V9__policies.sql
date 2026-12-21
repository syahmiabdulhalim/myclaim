CREATE TABLE policies (
    policy_number  VARCHAR(64) PRIMARY KEY,
    holder_id      VARCHAR(64) NOT NULL,
    market_code    VARCHAR(10) NOT NULL REFERENCES markets(code),
    lob_code       VARCHAR(32) NOT NULL REFERENCES lines_of_business(code),
    effective_from DATE NOT NULL,
    effective_to   DATE NOT NULL,
    sum_insured    NUMERIC(14, 2) NOT NULL CHECK (sum_insured > 0),
    CHECK (effective_to >= effective_from)
);

CREATE INDEX idx_policies_holder ON policies(holder_id);

-- No FK from claims.policy_number: claims filed before V9 may reference policies that never existed.
ALTER TABLE claims ADD COLUMN IF NOT EXISTS incident_date DATE;

-- Demo policies for the seeded claimant (amounts in the market's own currency).
INSERT INTO policies (policy_number, holder_id, market_code, lob_code, effective_from, effective_to, sum_insured) VALUES
    ('POL-MY-1001', 'claimant-01', 'MY', 'MOTOR',    '2026-01-01', '2027-12-31',  80000.00),
    ('POL-SG-2001', 'claimant-01', 'SG', 'PROPERTY', '2026-01-01', '2027-12-31', 500000.00),
    ('POL-MY-0999', 'claimant-01', 'MY', 'MOTOR',    '2024-01-01', '2024-12-31',  60000.00);
