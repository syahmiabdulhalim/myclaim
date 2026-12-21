package com.example.claim.claims;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Duration;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.*;

@ExtendWith(MockitoExtension.class)
class ClaimServiceSlaTest {

    @InjectMocks
    private ClaimService claimService;

    @BeforeEach
    void setUp() {
        // Mockito injects nulls for unused repositories since calculateSlaDueAt is pure logic
    }

    @Test
    void submittedNormalPriorityShouldBe24Hours() {
        Instant now = Instant.now();
        Instant due = claimService.calculateSlaDueAt(ClaimStatus.SUBMITTED, "NORMAL");

        assertNotNull(due);
        long hours = Duration.between(now, due).toHours();
        assertTrue(hours >= 23 && hours <= 24, "Expected ~24h, got " + hours + "h");
    }

    @Test
    void submittedHighPriorityShouldBeHalvedTo12Hours() {
        Instant now = Instant.now();
        Instant due = claimService.calculateSlaDueAt(ClaimStatus.SUBMITTED, "HIGH");

        assertNotNull(due);
        long hours = Duration.between(now, due).toHours();
        assertTrue(hours >= 11 && hours <= 12, "Expected ~12h, got " + hours + "h");
    }

    @Test
    void inReviewHighPriorityShouldBe36Hours() {
        Instant now = Instant.now();
        Instant due = claimService.calculateSlaDueAt(ClaimStatus.IN_REVIEW, "HIGH");

        assertNotNull(due);
        long hours = Duration.between(now, due).toHours();
        assertTrue(hours >= 35 && hours <= 36, "Expected ~36h, got " + hours + "h");
    }

    @Test
    void terminalStatusesShouldReturnNullSla() {
        assertNull(claimService.calculateSlaDueAt(ClaimStatus.SETTLED, "NORMAL"));
        assertNull(claimService.calculateSlaDueAt(ClaimStatus.REJECTED, "HIGH"));
    }

    @Test
    void rfiPausesTheClockAndTheReplyResumesItWithTheTimeThatWasLeft() {
        Claim claim = new Claim();
        claim.setStatus(ClaimStatus.IN_REVIEW);
        claim.setSlaDueAt(Instant.now().plus(Duration.ofHours(10)));

        claim.setStatus(ClaimStatus.PENDING_INFO);
        assertNull(claim.getSlaDueAt(), "no deadline while waiting on the claimant");

        claim.setStatus(ClaimStatus.IN_REVIEW);
        long minutesLeft = Duration.between(Instant.now(), claim.getSlaDueAt()).toMinutes();
        assertTrue(minutesLeft > 9 * 60 && minutesLeft <= 10 * 60, "Expected ~10h left, got " + minutesLeft + "min");
        assertNull(claim.getSlaPausedSeconds());
    }

    @Test
    void anOverdueClaimIsStillOverdueAfterTheReply() {
        Claim claim = new Claim();
        claim.setStatus(ClaimStatus.IN_REVIEW);
        claim.setSlaDueAt(Instant.now().minus(Duration.ofHours(2)));

        claim.setStatus(ClaimStatus.PENDING_INFO);
        claim.setStatus(ClaimStatus.IN_REVIEW);

        assertTrue(claim.getSlaDueAt().isBefore(Instant.now()));
    }
}
