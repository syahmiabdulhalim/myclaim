package com.example.claim.claims;

import java.util.Set;

public enum ClaimStatus {
    SUBMITTED,
    ASSIGNED,
    IN_REVIEW,
    PENDING_INFO,
    APPROVED,
    REJECTED,
    SETTLED;

    public Set<ClaimStatus> allowedTransitions() {
        return switch (this) {
            case SUBMITTED -> Set.of(ASSIGNED);
            case ASSIGNED -> Set.of(IN_REVIEW, REJECTED);
            case IN_REVIEW -> Set.of(PENDING_INFO, APPROVED, REJECTED);
            case PENDING_INFO -> Set.of(IN_REVIEW);
            case APPROVED -> Set.of(SETTLED);
            case REJECTED, SETTLED -> Set.of();
        };
    }

    public boolean canTransitionTo(ClaimStatus target) {
        return allowedTransitions().contains(target);
    }
}