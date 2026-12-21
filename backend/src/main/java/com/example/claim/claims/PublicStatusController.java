package com.example.claim.claims;

import com.example.claim.common.RateLimiter;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.OffsetDateTime;

/**
 * Status check without signing in. The claim number alone is not enough: the policy number must match too,
 * and the answer is the stage and dates only, never money, people or incident details.
 * POST keeps the policy number out of URLs and access logs.
 */
@RestController
@RequestMapping("/api/v1/public")
public class PublicStatusController {

    public record StatusQuery(String claimNumber, String policyNumber) {}

    public record PublicStatus(String claimNumber, ClaimStatus status, String marketCode, String lobCode,
                               LocalDate submittedOn, OffsetDateTime updatedAt) {}

    private final ClaimRepository claims;
    private final RateLimiter limiter;
    private final int perMinute;

    public PublicStatusController(ClaimRepository claims, RateLimiter limiter, @Value("${app.public-status.per-minute:10}") int perMinute) {
        this.claims = claims;
        this.limiter = limiter;
        this.perMinute = perMinute;
    }

    @PostMapping("/claim-status")
    public PublicStatus status(@RequestBody StatusQuery q, HttpServletRequest request) {
        // The socket address, not X-Forwarded-For: a header anyone can set would let a caller pick a fresh key per try.
        // Behind a proxy, set server.forward-headers-strategy so this becomes the real client.
        if (!limiter.tryAcquire("status:" + request.getRemoteAddr(), perMinute)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many checks from this address. Try again in a minute");
        }
        String number = q == null || q.claimNumber() == null ? "" : q.claimNumber().trim();
        String policy = q == null || q.policyNumber() == null ? "" : q.policyNumber().trim();
        // One answer for "no such claim" and "wrong policy", so the form cannot confirm that a claim number exists.
        Claim c = number.isEmpty() || policy.isEmpty() ? null : claims.findByClaimNumberIgnoreCase(number)
            .filter(found -> found.getPolicyNumber().equalsIgnoreCase(policy)).orElse(null);
        if (c == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No claim matches that claim number and policy number");
        return new PublicStatus(c.getClaimNumber(), c.getStatus(), c.getMarketCode(), c.getLobCode(),
            c.getCreatedAt().toLocalDate(), c.getUpdatedAt());
    }
}
