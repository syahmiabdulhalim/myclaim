-- Reserve & payment ledger. claims.estimated_reserve / settled_amount become running totals of these rows.
CREATE TABLE claim_transactions (
    id         UUID PRIMARY KEY,
    claim_id   UUID NOT NULL REFERENCES claims(id),
    type       VARCHAR(16) NOT NULL CHECK (type IN ('RESERVE', 'PAYMENT')),
    amount     NUMERIC(14, 2) NOT NULL CHECK (amount <> 0),
    note       VARCHAR(500),
    created_by VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    -- RESERVE rows are signed changes; PAYMENT rows are always money going out.
    CHECK (type = 'RESERVE' OR amount > 0)
);

CREATE INDEX idx_claim_transactions_claim ON claim_transactions(claim_id, created_at);

-- A financial ledger is append-only: corrections are new rows, never edits.
CREATE FUNCTION forbid_claim_transaction_change() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'claim_transactions is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER claim_transactions_append_only
    BEFORE UPDATE OR DELETE ON claim_transactions
    FOR EACH ROW EXECUTE FUNCTION forbid_claim_transaction_change();

-- Opening balances so ledger sums match the totals already stored on existing claims.
INSERT INTO claim_transactions (id, claim_id, type, amount, note, created_by)
SELECT gen_random_uuid(), id, 'RESERVE', estimated_reserve, 'Opening balance (before ledger)', 'SYSTEM'
FROM claims WHERE estimated_reserve <> 0;

INSERT INTO claim_transactions (id, claim_id, type, amount, note, created_by)
SELECT gen_random_uuid(), id, 'PAYMENT', settled_amount, 'Opening balance (before ledger)', 'SYSTEM'
FROM claims WHERE settled_amount > 0;
