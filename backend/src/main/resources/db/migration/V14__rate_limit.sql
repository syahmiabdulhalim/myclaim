-- Per-minute counters shared by every backend instance; old windows are swept every few minutes.
CREATE TABLE rate_limit_hits (
    bucket        VARCHAR(200) NOT NULL,
    window_start  TIMESTAMPTZ  NOT NULL,
    hits          INT          NOT NULL,
    PRIMARY KEY (bucket, window_start)
);
CREATE INDEX idx_rate_limit_window ON rate_limit_hits (window_start);
