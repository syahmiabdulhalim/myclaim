package com.example.claim.notify;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class ClaimStatusNotifierTest {

    private final ClaimStatusNotifier notifier = new ClaimStatusNotifier(null, null, null, "https://claims.example");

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

}