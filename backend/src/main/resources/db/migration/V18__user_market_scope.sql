-- Markets a staff member or manager works in. Empty = every market (regional roles); claimants ignore it.
ALTER TABLE users ADD COLUMN IF NOT EXISTS market_codes JSONB NOT NULL DEFAULT '[]';
