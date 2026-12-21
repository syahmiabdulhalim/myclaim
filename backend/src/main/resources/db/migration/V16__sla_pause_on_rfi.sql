-- The SLA clock stops while a claim waits on the claimant (PENDING_INFO); we keep the time that was left.
ALTER TABLE claims ADD COLUMN IF NOT EXISTS sla_paused_seconds BIGINT;

-- Claims already waiting have no saved remainder, so they get a fresh review clock when the claimant replies.
UPDATE claims SET sla_due_at = NULL WHERE status = 'PENDING_INFO';
