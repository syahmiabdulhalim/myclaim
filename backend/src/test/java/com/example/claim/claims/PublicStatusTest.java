package com.example.claim.claims;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class PublicStatusTest {

    /** Counts per bucket in memory; the real one counts in PostgreSQL and is tested in RateLimiterTest. */
    static class CountingLimiter extends com.example.claim.common.RateLimiter {
        private final java.util.Map<String, Integer> hits = new java.util.HashMap<>();
        CountingLimiter() { super(null); }
        @Override public boolean tryAcquire(String bucket, int perMinute) { return hits.merge(bucket, 1, Integer::sum) <= perMinute; }
    }


    private final ClaimRepository repo = mock(ClaimRepository.class);
    private final PublicStatusController controller = new PublicStatusController(repo, new CountingLimiter(), 3);
    private final MockHttpServletRequest from = new MockHttpServletRequest();

    private void seed() {
        Claim c = new Claim();
        c.setClaimNumber("CLM-MY-ABC123");
        c.setPolicyNumber("POL-MY-1001");
        c.setStatus(ClaimStatus.IN_REVIEW);
        c.setMarketCode("MY");
        c.setLobCode("MOTOR");
        c.setCreatedAt(OffsetDateTime.parse("2026-12-01T09:00:00+08:00"));
        c.setUpdatedAt(OffsetDateTime.parse("2026-12-02T10:00:00+08:00"));
        when(repo.findByClaimNumberIgnoreCase("clm-my-abc123")).thenReturn(Optional.of(c));
    }

    @Test
    void matchingNumbersReturnTheStageOnly() {
        seed();
        var s = controller.status(new PublicStatusController.StatusQuery(" clm-my-abc123 ", "pol-my-1001"), from);
        assertEquals(ClaimStatus.IN_REVIEW, s.status());
        assertEquals("CLM-MY-ABC123", s.claimNumber());
        assertEquals("2026-12-01", s.submittedOn().toString());
    }

    @Test
    void wrongPolicyLooksTheSameAsNoClaim() {
        seed();
        var wrong = assertThrows(ResponseStatusException.class,
            () -> controller.status(new PublicStatusController.StatusQuery("clm-my-abc123", "POL-MY-9999"), from));
        var missing = assertThrows(ResponseStatusException.class,
            () -> controller.status(new PublicStatusController.StatusQuery("CLM-XX-000000", "POL-MY-1001"), from));
        assertEquals(404, wrong.getStatusCode().value());
        assertEquals(wrong.getReason(), missing.getReason());
    }

    @Test
    void blankInputIsNotFound() {
        assertThrows(ResponseStatusException.class, () -> controller.status(new PublicStatusController.StatusQuery(" ", null), from));
        assertThrows(ResponseStatusException.class, () -> controller.status(null, from));
    }

    @Test
    void fourthCheckInAMinuteFromOneAddressIsRefused() {
        seed();
        var q = new PublicStatusController.StatusQuery("clm-my-abc123", "POL-MY-1001");
        for (int i = 0; i < 3; i++) controller.status(q, from);
        var refused = assertThrows(ResponseStatusException.class, () -> controller.status(q, from));
        assertEquals(429, refused.getStatusCode().value());

        MockHttpServletRequest other = new MockHttpServletRequest();
        other.setRemoteAddr("10.0.0.9");
        assertEquals(ClaimStatus.IN_REVIEW, controller.status(q, other).status());
    }
}
