-- Transactional outbox: each claim event is written in the same transaction as the change,
-- then OutboxRelay sends it to Kafka. A broker outage delays events; it never loses them.
CREATE TABLE claim_event_outbox (
    id          BIGSERIAL PRIMARY KEY,
    claim_id    UUID NOT NULL,
    action      VARCHAR(50) NOT NULL,
    from_status VARCHAR(32),
    to_status   VARCHAR(32),
    created_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    sent_at     TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_claim_event_outbox_unsent ON claim_event_outbox(id) WHERE sent_at IS NULL;
