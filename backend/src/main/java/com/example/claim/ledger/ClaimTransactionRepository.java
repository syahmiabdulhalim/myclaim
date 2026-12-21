package com.example.claim.ledger;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ClaimTransactionRepository extends JpaRepository<ClaimTransaction, UUID> {
    List<ClaimTransaction> findByClaimIdOrderByCreatedAtAsc(UUID claimId);
}
