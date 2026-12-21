package com.example.claim.audit;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuditService {

    private final ClaimAuditLogRepository auditRepository;
    private final org.springframework.jdbc.core.simple.JdbcClient jdbc;

    @Transactional
    public void log(UUID claimId, String action, String performedBy, String fromStatus, String toStatus, String notes) {
        ClaimAuditLog entry = new ClaimAuditLog();
        entry.setClaimId(claimId);
        entry.setAction(action);
        entry.setPerformedBy(performedBy);
        entry.setFromStatus(fromStatus);
        entry.setToStatus(toStatus);
        entry.setNotes(notes);
        auditRepository.save(entry);
        // Same transaction as the change: the event exists exactly when the change does. OutboxRelay sends it on.
        jdbc.sql("INSERT INTO claim_event_outbox (claim_id, action, from_status, to_status) VALUES (?, ?, ?, ?)")
            .params(claimId, action, fromStatus, toStatus)
            .update();
    }

    @Transactional(readOnly = true)
    public List<ClaimAuditLog> getHistory(UUID claimId) {
        return auditRepository.findByClaimIdOrderByCreatedAtDesc(claimId);
    }
}