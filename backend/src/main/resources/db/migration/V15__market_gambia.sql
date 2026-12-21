-- The Gambia, in dalasi. The rate is approximate (about 72 GMD to 1 USD); update it with the others.
INSERT INTO markets (code, name, currency_code, fx_rate_to_usd, default_sla_hours)
VALUES ('GM', 'Gambia', 'GMD', 0.014000, 72)
ON CONFLICT (code) DO NOTHING;
