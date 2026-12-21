-- One row per claim event that has had its e-mail sent, so a redelivered event (Kafka is at-least-once) is not e-mailed twice.
CREATE TABLE IF NOT EXISTS claim_email_sent (
    event_id BIGINT PRIMARY KEY,
    sent_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
