-- 4.1 Claim Documents Table
CREATE TABLE IF NOT EXISTS claim_documents (
    id UUID PRIMARY KEY,
    claim_id UUID NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    file_size BIGINT NOT NULL,
    storage_path VARCHAR(500) NOT NULL,
    uploaded_by VARCHAR(100) NOT NULL,
    uploaded_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_claim_documents_claim_id ON claim_documents(claim_id);

-- 4.2 Multi-Currency & FX Columns on Markets
ALTER TABLE markets
    ADD COLUMN IF NOT EXISTS currency_code VARCHAR(10) NOT NULL DEFAULT 'USD',
    ADD COLUMN IF NOT EXISTS fx_rate_to_usd NUMERIC(12, 6) NOT NULL DEFAULT 1.000000;

UPDATE markets SET currency_code = 'MYR', fx_rate_to_usd = 0.225000 WHERE code = 'MY';
UPDATE markets SET currency_code = 'SGD', fx_rate_to_usd = 0.745000 WHERE code = 'SG';
UPDATE markets SET currency_code = 'THB', fx_rate_to_usd = 0.029000 WHERE code = 'TH';
UPDATE markets SET currency_code = 'IDR', fx_rate_to_usd = 0.000063 WHERE code = 'ID';