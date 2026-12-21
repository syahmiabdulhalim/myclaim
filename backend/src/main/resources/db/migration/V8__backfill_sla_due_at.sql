-- Claims created after V6 never got an SLA (the service didn't set it); give open ones the V6 default.
UPDATE claims
SET sla_due_at = created_at + INTERVAL '72 hours'
WHERE status NOT IN ('SETTLED', 'REJECTED')
  AND sla_due_at IS NULL;
