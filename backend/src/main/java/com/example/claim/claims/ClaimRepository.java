package com.example.claim.claims;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClaimRepository extends JpaRepository<Claim, UUID>, JpaSpecificationExecutor<Claim> {

    @Query("""
        SELECT c FROM Claim c
        WHERE (:marketCode IS NULL OR c.marketCode = :marketCode)
          AND (:status IS NULL OR c.status = :status)
          AND (:assignedOfficerId IS NULL OR c.assignedOfficerId = :assignedOfficerId)
          AND (:claimantId IS NULL OR c.claimantId = :claimantId)
        ORDER BY c.createdAt DESC
    """)
    List<Claim> findFiltered(
        @Param("marketCode") String marketCode,
        @Param("status") ClaimStatus status,
        @Param("assignedOfficerId") String assignedOfficerId,
        @Param("claimantId") String claimantId
    );

    Optional<Claim> findByClaimNumberIgnoreCase(String claimNumber);

    // Strict "before" keeps the claim being scored out of its own count.
    long countByPolicyNumberAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
        String policyNumber, OffsetDateTime since, OffsetDateTime before);
}
