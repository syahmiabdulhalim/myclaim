package com.example.claim.ledger;

import com.example.claim.audit.AuditService;
import com.example.claim.claims.Claim;
import com.example.claim.claims.ClaimStatus;
import com.example.claim.policies.Policy;
import com.example.claim.policies.PolicyRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class LedgerServiceTest {

    @Mock private ClaimTransactionRepository transactionRepository;
    @Mock private PolicyRepository policyRepository;
    @Mock private AuditService auditService;
    @InjectMocks private LedgerService ledger;

    private Claim claim;

    @BeforeEach
    void setUp() {
        claim = new Claim();
        claim.setId(UUID.randomUUID());
        claim.setPolicyNumber("POL-MY-1001");
        claim.setStatus(ClaimStatus.IN_REVIEW);
        Policy policy = new Policy();
        policy.setSumInsured(new BigDecimal("10000.00"));
        when(policyRepository.findById("POL-MY-1001")).thenReturn(Optional.of(policy));
        when(transactionRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    private void post(TransactionType type, String amount) {
        ledger.post(claim, type, new BigDecimal(amount), null, UUID.randomUUID(), "staff-01");
    }

    private String rejection(TransactionType type, String amount) {
        return assertThrows(ResponseStatusException.class, () -> post(type, amount)).getReason();
    }

    @Test
    void reserveChangesAccumulateAndAreRecorded() {
        post(TransactionType.RESERVE, "5000");
        post(TransactionType.RESERVE, "-1500.50");
        assertEquals(new BigDecimal("3499.50"), claim.getEstimatedReserve());
        verify(transactionRepository, times(2)).save(any());
    }

    @Test
    void reserveCannotExceedSumInsuredOrGoNegative() {
        assertTrue(rejection(TransactionType.RESERVE, "10000.01").contains("exceed the sum insured"));
        assertTrue(rejection(TransactionType.RESERVE, "-1").contains("below the amount already paid"));
        assertEquals(0, claim.getEstimatedReserve().signum(), "rejected entries must not change totals");
        verify(transactionRepository, never()).save(any());
    }

    @Test
    void paymentOnlyOnApprovedClaimsAndWithinOutstandingReserve() {
        post(TransactionType.RESERVE, "3000");
        assertTrue(rejection(TransactionType.PAYMENT, "100").contains("APPROVED"));

        claim.setStatus(ClaimStatus.APPROVED);
        post(TransactionType.PAYMENT, "2000");
        assertTrue(rejection(TransactionType.PAYMENT, "1000.01").contains("exceeds the outstanding reserve 1000"));
        assertTrue(rejection(TransactionType.PAYMENT, "-5").contains("positive"));
        post(TransactionType.PAYMENT, "1000");
        assertEquals(new BigDecimal("3000"), claim.getSettledAmount());
    }

    @Test
    void reserveCannotDropBelowWhatWasPaid() {
        post(TransactionType.RESERVE, "3000");
        claim.setStatus(ClaimStatus.APPROVED);
        post(TransactionType.PAYMENT, "2000");
        assertTrue(rejection(TransactionType.RESERVE, "-1000.01").contains("below the amount already paid (2000)"));
    }

    @Test
    void zeroOrOverPreciseAmountsAreRejected() {
        assertTrue(rejection(TransactionType.RESERVE, "0").contains("zero"));
        assertTrue(rejection(TransactionType.RESERVE, "10.001").contains("2 decimal places"));
    }

    @Test
    void closedClaimsTakeNoEntries() {
        claim.setStatus(ClaimStatus.REJECTED);
        assertTrue(rejection(TransactionType.RESERVE, "100").contains("REJECTED"));
    }

    @Test
    void releaseOutstandingBringsReserveDownToPaid() {
        post(TransactionType.RESERVE, "3000");
        claim.setStatus(ClaimStatus.APPROVED);
        post(TransactionType.PAYMENT, "2500");

        ledger.releaseOutstanding(claim, "staff-01", "closing");
        assertEquals(new BigDecimal("2500"), claim.getEstimatedReserve());
        verify(transactionRepository).save(argThat(tx -> tx.getAmount().compareTo(new BigDecimal("-500")) == 0));

        clearInvocations(transactionRepository);
        ledger.releaseOutstanding(claim, "staff-01", "closing");
        verify(transactionRepository, never()).save(any());
    }

    @Test
    void aRetryWithTheSameKeyReturnsTheFirstEntryAndPostsNothing() {
        UUID key = UUID.randomUUID();
        ClaimTransaction first = ledger.post(claim, TransactionType.RESERVE, new BigDecimal("5000"), null, key, "staff-01");
        when(transactionRepository.findByClaimIdAndIdempotencyKey(claim.getId(), key)).thenReturn(Optional.of(first));

        ClaimTransaction again = ledger.post(claim, TransactionType.RESERVE, new BigDecimal("5000.00"), null, key, "staff-01");

        assertSame(first, again);
        assertEquals(0, new BigDecimal("5000").compareTo(claim.getEstimatedReserve()), "reserve not doubled");
        verify(transactionRepository, times(1)).save(any());
    }

    @Test
    void reusingAKeyForADifferentAmountIsRefused() {
        UUID key = UUID.randomUUID();
        ClaimTransaction first = ledger.post(claim, TransactionType.RESERVE, new BigDecimal("5000"), null, key, "staff-01");
        when(transactionRepository.findByClaimIdAndIdempotencyKey(claim.getId(), key)).thenReturn(Optional.of(first));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
            () -> ledger.post(claim, TransactionType.RESERVE, new BigDecimal("6000"), null, key, "staff-01"));
        assertEquals(409, ex.getStatusCode().value());
    }
}
