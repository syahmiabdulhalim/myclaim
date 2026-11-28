CREATE TABLE markets (
    code VARCHAR(10) PRIMARY KEY,
    name VARCHAR(64) NOT NULL,
    currency_code VARCHAR(3) NOT NULL,
    fx_rate_to_usd NUMERIC(12, 6) NOT NULL,
    default_sla_hours INT NOT NULL DEFAULT 72,
    active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE lines_of_business (
    code VARCHAR(32) PRIMARY KEY,
    display_name VARCHAR(64) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE claims (
    id UUID PRIMARY KEY,
    claim_number VARCHAR(32) UNIQUE NOT NULL,
    market_code VARCHAR(10) NOT NULL REFERENCES markets(code),
    lob_code VARCHAR(32) NOT NULL REFERENCES lines_of_business(code),
    policy_number VARCHAR(64) NOT NULL,
    claimant_id VARCHAR(64) NOT NULL,
    description TEXT NOT NULL,
    incident_details JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(32) NOT NULL,
    assigned_officer_id VARCHAR(64),
    estimated_reserve NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    settled_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_claims_market_status ON claims(market_code, status);
CREATE INDEX idx_claims_officer_status ON claims(assigned_officer_id, status);

-- Seed data awal (boleh ditambah/diubah terus di DB tanpa ubah kod Java)
INSERT INTO markets (code, name, currency_code, fx_rate_to_usd, default_sla_hours) VALUES
    ('MY', 'Malaysia', 'MYR', 0.225000, 72),
    ('SG', 'Singapore', 'SGD', 0.745000, 48),
    ('TH', 'Thailand', 'THB', 0.029000, 72),
    ('ID', 'Indonesia', 'IDR', 0.000063, 72),
    ('PH', 'Philippines', 'PHP', 0.017200, 72),
    ('AU', 'Australia', 'AUD', 0.650000, 48);

INSERT INTO lines_of_business (code, display_name) VALUES
    ('MOTOR', 'Motor'),
    ('PROPERTY', 'Property');