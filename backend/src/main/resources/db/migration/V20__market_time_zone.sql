-- Each market's "today" for incident-date checks. Markets spanning zones use the easternmost,
-- so nobody's local today is rejected as the future (Indonesia: WIT, Australia: Sydney).
ALTER TABLE markets ADD COLUMN IF NOT EXISTS time_zone VARCHAR(64) NOT NULL DEFAULT 'UTC';
UPDATE markets SET time_zone = CASE code
    WHEN 'MY' THEN 'Asia/Kuala_Lumpur'
    WHEN 'SG' THEN 'Asia/Singapore'
    WHEN 'TH' THEN 'Asia/Bangkok'
    WHEN 'ID' THEN 'Asia/Jayapura'
    WHEN 'PH' THEN 'Asia/Manila'
    WHEN 'AU' THEN 'Australia/Sydney'
    WHEN 'GM' THEN 'Africa/Banjul'
    ELSE time_zone END;
