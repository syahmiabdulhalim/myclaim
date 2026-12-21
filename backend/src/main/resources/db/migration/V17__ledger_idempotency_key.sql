-- A retried request (timeout, double submit) carries the same key, so it can't post the same money twice.
ALTER TABLE claim_transactions ADD COLUMN IF NOT EXISTS idempotency_key UUID;
CREATE UNIQUE INDEX IF NOT EXISTS uq_claim_transactions_idempotency
    ON claim_transactions(claim_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
