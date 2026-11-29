ALTER TABLE claims
    ADD COLUMN IF NOT EXISTS sla_due_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL';

CREATE INDEX IF NOT EXISTS idx_claims_sla_due_at ON claims(sla_due_at);

-- Tetapkan tarikh SLA awal untuk tuntutan sedia ada yang masih terbuka
UPDATE claims
SET sla_due_at = created_at + INTERVAL '72 hours'
WHERE status NOT IN ('SETTLED', 'REJECTED')
  AND sla_due_at IS NULL;