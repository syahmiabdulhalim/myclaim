package com.example.claim.claims;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

public interface ClaimRepository extends JpaRepository<Claim, UUID>, JpaSpecificationExecutor<Claim> {

    Optional<Claim> findByClaimNumberIgnoreCase(String claimNumber);

    // Strict "before" keeps the claim being scored out of its own count.
    long countByPolicyNumberAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
        String policyNumber, OffsetDateTime since, OffsetDateTime before);
}
