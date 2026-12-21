package com.example.claim.events;

import java.time.Instant;
import java.util.UUID;

/** Something happened to a claim (the same moves the audit trail records). Sent on the claim-events topic, keyed by claim. */
public record ClaimEvent(long id, UUID claimId, String action, String fromStatus, String toStatus, Instant at) {

    public static final String TOPIC = "claim-events";

    public boolean statusChanged() {
        return toStatus != null && !toStatus.equals(fromStatus);
    }
}
