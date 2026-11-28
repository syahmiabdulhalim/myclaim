package com.example.claim.rfi;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface InformationRequestRepository extends JpaRepository<InformationRequest, UUID> {
    List<InformationRequest> findByClaimIdOrderByCreatedAtDesc(UUID claimId);
}