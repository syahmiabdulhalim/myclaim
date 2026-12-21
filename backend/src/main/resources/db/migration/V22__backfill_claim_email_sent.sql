-- The claim-email consumer now starts at the earliest offset when its group is new, replaying the topic.
-- Events relayed before claim_email_sent existed were already e-mailed: mark them so the replay skips them.
INSERT INTO claim_email_sent (event_id, sent_at)
SELECT id, sent_at FROM claim_event_outbox WHERE sent_at IS NOT NULL
ON CONFLICT (event_id) DO NOTHING;
