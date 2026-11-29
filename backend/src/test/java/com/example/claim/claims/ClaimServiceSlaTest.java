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
}