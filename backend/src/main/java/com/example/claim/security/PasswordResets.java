package com.example.claim.security;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** One-time reset links: 30 minutes, single use, stored only as a hash. */
@Service
public class PasswordResets {

    static final Duration TTL = Duration.ofMinutes(30);
    private final JdbcTemplate jdbc;

    public PasswordResets(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public String issue(String username) {
        // A newer link replaces any older one still waiting.
        jdbc.update("UPDATE password_reset_tokens SET used_at = now() WHERE username = ? AND used_at IS NULL", username);
        String token = Tokens.newToken();
        jdbc.update("INSERT INTO password_reset_tokens (username, token_hash, expires_at) VALUES (?, ?, ?)",
            username, Tokens.hash(token), Timestamp.from(Instant.now().plus(TTL)));
        return token;
    }

    /** The username, if the link is live; it is used up by this call. */
    @Transactional
    public Optional<String> consume(String token) {
        List<String> users = jdbc.queryForList("""
            UPDATE password_reset_tokens SET used_at = now()
            WHERE token_hash = ? AND used_at IS NULL AND expires_at > now()
            RETURNING username
            """, String.class, Tokens.hash(token));
        return users.stream().findFirst();
    }
}
