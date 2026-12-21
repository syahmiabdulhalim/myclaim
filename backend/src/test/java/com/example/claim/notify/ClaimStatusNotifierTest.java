package com.example.claim.notify;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ClaimStatusNotifierTest {

    private final ClaimStatusNotifier notifier = new ClaimStatusNotifier(null, null, null, "https://claims.example", null, mock(org.springframework.transaction.PlatformTransactionManager.class));

    @Test
    void askingForInformationReadsAsARequest() {
        assertEquals("We need more information for claim CLM-1", ClaimStatusNotifier.subject("CLM-1", "PENDING_INFO"));
        assertEquals("Claim CLM-1 is now in review", ClaimStatusNotifier.subject("CLM-1", "IN_REVIEW"));
    }

    @Test
    void bodyNamesTheStatusTheNextStepAndTheLink() {
        String body = notifier.body("Ali", "CLM-1", "abc", "APPROVED");
        assertTrue(body.startsWith("Hello Ali,"));
        assertTrue(body.contains("Claim CLM-1 is now: Approved."));
        assertTrue(body.contains("Payment follows"));
        assertTrue(body.contains("https://claims.example/claims/abc"));
    }

    @Test
    void aRedeliveredEventIsNotEmailedAgain() {
        var claims = mock(com.example.claim.claims.ClaimRepository.class);
        var users = mock(com.example.claim.users.AppUserRepository.class);
        var mailer = mock(Mailer.class);
        var jdbc = mock(org.springframework.jdbc.core.simple.JdbcClient.class, RETURNS_DEEP_STUBS);
        when(jdbc.sql(anyString()).param(anyLong()).update()).thenReturn(1, 0); // first insert wins, the repeat conflicts

        var claim = new com.example.claim.claims.Claim();
        claim.setId(java.util.UUID.randomUUID());
        claim.setClaimantId("claimant-01");
        claim.setClaimNumber("CLM-1");
        var user = new com.example.claim.users.AppUser();
        user.setEmail("ali@example.com");
        user.setFullName("Ali");
        when(claims.findById(claim.getId())).thenReturn(java.util.Optional.of(claim));
        when(users.findByUsername("claimant-01")).thenReturn(java.util.Optional.of(user));

        var real = new ClaimStatusNotifier(claims, users, mailer, "https://claims.example", jdbc,
            mock(org.springframework.transaction.PlatformTransactionManager.class));
        var event = new com.example.claim.events.ClaimEvent(7, claim.getId(), "STATUS_UPDATED", "SUBMITTED", "ASSIGNED", java.time.Instant.now());
        real.on(event);
        real.on(event);

        verify(mailer, times(1)).send(eq("ali@example.com"), anyString(), anyString());
    }
}
