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
    }

    @Transactional(readOnly = true)
    public List<ClaimAuditLog> getHistory(UUID claimId) {
        return auditRepository.findByClaimIdOrderByCreatedAtDesc(claimId);
    }
}