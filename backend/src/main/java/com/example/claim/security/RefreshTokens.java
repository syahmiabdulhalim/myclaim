package com.example.claim.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/**
 * Refresh tokens rotate: each one works once and is swapped for a new one. Presenting a token that was already
 * swapped means someone else holds a copy, so every session of that user is ended.
 */
@Service
public class RefreshTokens {

    static final Duration REUSE_GRACE = Duration.ofSeconds(30);
    private final JdbcTemplate jdbc;
    private final Duration ttl;

    public RefreshTokens(JdbcTemplate jdbc, @Value("${app.refresh.days:7}") long days) {
        this.jdbc = jdbc;
        this.ttl = Duration.ofDays(days);
    }

    public Duration ttl() {
        return ttl;
    }

    @Transactional
    public String issue(String username) {
        String token = Tokens.newToken();
        jdbc.update("INSERT INTO refresh_tokens (username, token_hash, expires_at) VALUES (?, ?, ?)",
            username, Tokens.hash(token), Timestamp.from(Instant.now().plus(ttl)));
        return token;
    }

    /** The username the token belonged to, if it was live; the token is used up either way. */
    @Transactional
    public Optional<String> rotate(String token) {
        record Row(String username, Instant expiresAt, Instant revokedAt) {}
        List<Row> rows = jdbc.query("SELECT username, expires_at, revoked_at FROM refresh_tokens WHERE token_hash = ? FOR UPDATE",
            (rs, i) -> new Row(rs.getString(1), rs.getTimestamp(2).toInstant(),
                rs.getTimestamp(3) == null ? null : rs.getTimestamp(3).toInstant()), Tokens.hash(token));
        if (rows.isEmpty()) return Optional.empty();
        Row row = rows.get(0);
        if (row.revokedAt() != null) {
            // Two tabs renewing at once both send the same token; the loser is not a thief. Past the grace, it is.
            if (row.revokedAt().isBefore(Instant.now().minus(REUSE_GRACE))) revokeAll(row.username());
            return Optional.empty();
        }
        jdbc.update("UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = ?", Tokens.hash(token));
        return row.expiresAt().isAfter(Instant.now()) ? Optional.of(row.username()) : Optional.empty();
    }

    public void revoke(String token) {
        jdbc.update("UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = ? AND revoked_at IS NULL", Tokens.hash(token));
    }

    /** Signs a user out everywhere: disabled accounts and password resets call this. */
    public void revokeAll(String username) {
        jdbc.update("UPDATE refresh_tokens SET revoked_at = now() WHERE username = ? AND revoked_at IS NULL", username);
    }
}
