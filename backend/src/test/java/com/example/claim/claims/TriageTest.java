package com.example.claim.claims;

import com.example.claim.policies.Policy;
import com.example.claim.policies.PolicyRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TriageTest {

    private static final LocalDate START = LocalDate.of(2025, 1, 1);

    private static Policy policy() {
        Policy p = new Policy();
        p.setPolicyNumber("POL-MY-1001");
        p.setEffectiveFrom(START);
        p.setEffectiveTo(LocalDate.of(2025, 12, 31));
        p.setSumInsured(new BigDecimal("10000.00"));
        return p;
    }

    @Test
    void cleanClaimScoresZeroAndIsNormal() {
        var r = Triage.score(policy(), START.plusDays(100), START.plusDays(102), 0, new BigDecimal("1000"));
        assertEquals(0, r.score());
        assertTrue(r.reasons().isEmpty());
        assertEquals("NORMAL", r.priority());
    }

    @Test
    void earlyIncidentBoundaryIsDay30() {
        assertEquals(30, Triage.score(policy(), START.plusDays(30), START.plusDays(31), 0, null).score());
        assertEquals(0, Triage.score(policy(), START.plusDays(31), START.plusDays(32), 0, null).score());
    }

    @Test
    void lateReportingBoundaryIsAfterDay30() {
        assertEquals(0, Triage.score(policy(), START.plusDays(100), START.plusDays(130), 0, null).score());
        var late = Triage.score(policy(), START.plusDays(100), START.plusDays(131), 0, null);
        assertEquals(20, late.score());
        assertEquals("Reported 31 days after incident (+20)", late.reasons().get(0));
    }

    @Test
    void priorClaimsAreCappedAt45() {
        assertEquals(15, Triage.score(null, null, START, 1, null).score());
        assertEquals(45, Triage.score(null, null, START, 7, null).score());
    }

    @Test
    void largeReserveAddsPointsAtHalfSumInsured() {
        assertEquals(0, Triage.score(policy(), START.plusDays(100), START.plusDays(100), 0, new BigDecimal("4999.99")).score());
        var big = Triage.score(policy(), START.plusDays(100), START.plusDays(100), 0, new BigDecimal("5000"));
        assertEquals(30, big.score());
        assertEquals("Reserve is 50% of sum insured (+30)", big.reasons().get(0));
    }

    @Test
    void combinedFlagsReachHigh() {
        var r = Triage.score(policy(), START.plusDays(5), START.plusDays(6), 2, null); // 30 + 30
        assertEquals(60, r.score());
        assertEquals("HIGH", r.priority());
        assertEquals(2, r.reasons().size());
    }

    @Test
    void preLedgerClaimsWithoutPolicyOrDateStillScore() {
        assertEquals(0, Triage.score(null, null, START, 0, new BigDecimal("999999")).score());
    }

    // --- applyTriage wiring ---

    @Mock private PolicyRepository policyRepository;
    @Mock private ClaimRepository claimRepository;
    @InjectMocks private ClaimService claimService;

    @Test
    void escalationToHighPullsSlaInButNeverPushesItOut() {
        when(policyRepository.findById("POL-MY-1001")).thenReturn(Optional.of(policy()));
        when(claimRepository.countByPolicyNumberAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(anyString(), any(), any()))
            .thenReturn(0L);

        Claim claim = new Claim();
        claim.setPolicyNumber("POL-MY-1001");
        claim.setIncidentDate(START.plusDays(3));          // +30 early incident
        claim.setStatus(ClaimStatus.IN_REVIEW);             // NORMAL SLA: 72h
        claim.setEstimatedReserve(new BigDecimal("6000"));  // +30 large reserve
        Instant normalDue = claim.getSlaDueAt();
        OffsetDateTime filedAt = START.plusDays(4).atStartOfDay().atOffset(ZoneOffset.UTC); // reported promptly

        claimService.applyTriage(claim, filedAt);
        assertEquals("HIGH", claim.getPriority());
        assertEquals(60, claim.getTriageScore());
        assertTrue(claim.getSlaDueAt().isBefore(normalDue.minus(30, ChronoUnit.HOURS)), "HIGH halves 72h to 36h");

        Instant almostDue = Instant.now().plus(1, ChronoUnit.HOURS);
        claim.setSlaDueAt(almostDue);
        claim.setPriority("NORMAL");
        claimService.applyTriage(claim, filedAt);
        assertEquals(almostDue, claim.getSlaDueAt(), "an earlier deadline is kept");
    }

    @Test
    void escalationWhilePausedShortensTheSavedTimeLeftButNeverLengthensIt() {
        when(policyRepository.findById("POL-MY-1001")).thenReturn(Optional.of(policy()));
        when(claimRepository.countByPolicyNumberAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(anyString(), any(), any()))
            .thenReturn(0L);
        OffsetDateTime filedAt = START.plusDays(4).atStartOfDay().atOffset(ZoneOffset.UTC);

        Claim claim = new Claim();
        claim.setPolicyNumber("POL-MY-1001");
        claim.setIncidentDate(START.plusDays(3));
        claim.setStatus(ClaimStatus.IN_REVIEW);             // NORMAL: ~72h left
        claim.setStatus(ClaimStatus.PENDING_INFO);          // paused with ~72h saved
        claim.setEstimatedReserve(new BigDecimal("6000"));

        claimService.applyTriage(claim, filedAt);
        assertEquals("HIGH", claim.getPriority());
        assertNull(claim.getSlaDueAt(), "still paused");
        long hours = claim.getSlaPausedSeconds() / 3600;
        assertTrue(hours >= 35 && hours <= 36, "capped at the HIGH 36h window, got " + hours + "h");

        claim.setSlaPausedSeconds(3600L);
        claim.setPriority("NORMAL");
        claimService.applyTriage(claim, filedAt);
        assertEquals(3600L, claim.getSlaPausedSeconds(), "less time left is kept");
    }
}
