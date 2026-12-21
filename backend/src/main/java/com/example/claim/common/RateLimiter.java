package com.example.claim.common;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

/**
 * Fixed one-minute windows counted in PostgreSQL, so every backend instance shares one count and a restart
 * forgets nothing. One upsert per check: the row for (bucket, this minute) is created or bumped, and the new
 * count decides.
 */
@Component
public class RateLimiter {

    private final JdbcTemplate jdbc;

    public RateLimiter(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public boolean tryAcquire(String bucket, int perMinute) {
        return tryAcquire(bucket, perMinute, Instant.now());
    }

    boolean tryAcquire(String bucket, int perMinute, Instant now) {
        Timestamp window = Timestamp.from(now.truncatedTo(ChronoUnit.MINUTES));
        Integer hits = jdbc.queryForObject("""
            INSERT INTO rate_limit_hits (bucket, window_start, hits) VALUES (?, ?, 1)
            ON CONFLICT (bucket, window_start) DO UPDATE SET hits = rate_limit_hits.hits + 1
            RETURNING hits
            """, Integer.class, bucket, window);
        return hits != null && hits <= perMinute;
    }

    /** Whether the bucket already used up this minute, without counting a hit: for limits that count only failures. */
    public boolean isSpent(String bucket, int perMinute) {
        Integer hits = jdbc.query("SELECT hits FROM rate_limit_hits WHERE bucket = ? AND window_start = ?",
            rs -> rs.next() ? rs.getInt(1) : 0, bucket, Timestamp.from(Instant.now().truncatedTo(ChronoUnit.MINUTES)));
        return hits != null && hits >= perMinute;
    }

    /** Windows older than an hour can never count again. */
    @Scheduled(fixedDelay = 5, timeUnit = java.util.concurrent.TimeUnit.MINUTES)
    public void sweep() {
        jdbc.update("DELETE FROM rate_limit_hits WHERE window_start < ?", Timestamp.from(Instant.now().minus(1, ChronoUnit.HOURS)));
    }
}
