package com.example.claim.claims;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ClaimStatusTest {

    @Test
    void shouldAllowValidTransitions() {
        assertTrue(ClaimStatus.SUBMITTED.canTransitionTo(ClaimStatus.ASSIGNED));
        assertTrue(ClaimStatus.ASSIGNED.canTransitionTo(ClaimStatus.IN_REVIEW));
        assertTrue(ClaimStatus.IN_REVIEW.canTransitionTo(ClaimStatus.PENDING_INFO));
        assertTrue(ClaimStatus.PENDING_INFO.canTransitionTo(ClaimStatus.IN_REVIEW));
        assertTrue(ClaimStatus.IN_REVIEW.canTransitionTo(ClaimStatus.APPROVED));
        assertTrue(ClaimStatus.APPROVED.canTransitionTo(ClaimStatus.SETTLED));
    }

    @Test
    void shouldBlockInvalidTransitions() {
        assertFalse(ClaimStatus.SUBMITTED.canTransitionTo(ClaimStatus.APPROVED));
        assertFalse(ClaimStatus.SUBMITTED.canTransitionTo(ClaimStatus.SETTLED));
        assertFalse(ClaimStatus.SETTLED.canTransitionTo(ClaimStatus.IN_REVIEW));
        assertFalse(ClaimStatus.REJECTED.canTransitionTo(ClaimStatus.APPROVED));
    }
}