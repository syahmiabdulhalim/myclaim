package com.example.claim.audit;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/claims")
@RequiredArgsConstructor
public class AuditController {

    private final AuditService auditService;

    @GetMapping("/{claimId}/audit")
    public List<ClaimAuditLog> getAuditHistory(@PathVariable UUID claimId) {
        return auditService.getHistory(claimId);
    }
}