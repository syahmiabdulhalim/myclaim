package com.example.claim.audit;

import com.example.claim.claims.ClaimService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/claims")
@RequiredArgsConstructor
public class AuditController {

    private final AuditService auditService;
    private final ClaimService claimService;

    @GetMapping("/{claimId}/audit")
    @PreAuthorize("hasAnyRole('CLAIMANT', 'STAFF', 'MANAGER')")
    public List<ClaimAuditLog> getAuditHistory(@PathVariable UUID claimId, Authentication auth) {
        claimService.getClaimForUser(claimId, auth);
        return auditService.getHistory(claimId);
    }
}