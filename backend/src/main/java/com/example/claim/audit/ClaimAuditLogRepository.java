package com.example.claim.audit;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface ClaimAuditLogRepository extends JpaRepository<ClaimAuditLog, UUID> {
    List<ClaimAuditLog> findByClaimIdOrderByCreatedAtDesc(UUID claimId);
}