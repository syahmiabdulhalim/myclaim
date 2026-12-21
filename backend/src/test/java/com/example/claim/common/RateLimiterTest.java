package com.example.claim.common;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

/** The shared limiter against PostgreSQL: counts per bucket and per minute, across callers. */
@SpringBootTest
class RateLimiterTest {

    @Autowired
    private RateLimiter limiter;
    @Autowired
    private JdbcTemplate jdbc;

    private final String bucket = "test:" + UUID.randomUUID();

    @AfterEach
    void cleanUp() {
        jdbc.update("DELETE FROM rate_limit_hits WHERE bucket LIKE ?", bucket + "%");
    }

    @Test
    void refusesPastTheLimitWithinAMinute() {
        Instant t = Instant.parse("2026-12-21T10:00:05Z");
        assertTrue(limiter.tryAcquire(bucket, 2, t));
        assertTrue(limiter.tryAcquire(bucket, 2, t.plusSeconds(20)));
        assertFalse(limiter.tryAcquire(bucket, 2, t.plusSeconds(40)));
    }

    @Test
    void theNextMinuteStartsAgain() {
        Instant t = Instant.parse("2026-12-21T10:00:59Z");
        assertTrue(limiter.tryAcquire(bucket, 1, t));
        assertFalse(limiter.tryAcquire(bucket, 1, t));
        assertTrue(limiter.tryAcquire(bucket, 1, t.plusSeconds(1)));
    }

    @Test
    void bucketsCountApart() {
        Instant t = Instant.parse("2026-12-21T10:00:00Z");
        assertTrue(limiter.tryAcquire(bucket + ":a", 1, t));
        assertTrue(limiter.tryAcquire(bucket + ":b", 1, t));
    }
}
