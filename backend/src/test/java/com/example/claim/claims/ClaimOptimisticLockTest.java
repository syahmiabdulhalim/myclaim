package com.example.claim.claims;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.orm.ObjectOptimisticLockingFailureException;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertThrows;

@SpringBootTest
class ClaimOptimisticLockTest {

    @Autowired
    private ClaimRepository claimRepository;

    @Test
    void shouldThrowOptimisticLockExceptionOnConcurrentUpdate() {
        Claim claim = new Claim();
        claim.setClaimNumber("CLM-TEST-" + UUID.randomUUID().toString().substring(0, 6));
        claim.setMarketCode("MY");
        claim.setLobCode("MOTOR");
        claim.setPolicyNumber("POL-LOCK-01");
        claim.setClaimantId("claimant-01");
        claim.setDescription("Lock test");
        claim.setStatus(ClaimStatus.SUBMITTED);

        Claim saved = claimRepository.saveAndFlush(claim);

        // Two officers load the same version concurrently
        Claim copy1 = claimRepository.findById(saved.getId()).orElseThrow();
        Claim copy2 = claimRepository.findById(saved.getId()).orElseThrow();

        copy1.setAssignedOfficerId("officer-01");
        copy1.setStatus(ClaimStatus.ASSIGNED);
        claimRepository.saveAndFlush(copy1);

        // Second officer tries to save stale version -> must fail
        copy2.setAssignedOfficerId("officer-02");
        copy2.setStatus(ClaimStatus.ASSIGNED);

        assertThrows(ObjectOptimisticLockingFailureException.class, () -> {
            claimRepository.saveAndFlush(copy2);
        });
    }
}