package com.example.claim.claims;

import com.example.claim.claims.dto.AssignClaimRequest;
import com.example.claim.claims.dto.CreateClaimRequest;
import com.example.claim.claims.dto.UpdateClaimRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/claims")
@RequiredArgsConstructor
public class ClaimController {

    private final ClaimService claimService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('CLAIMANT', 'STAFF', 'MANAGER')")
    public Claim createClaim(@Valid @RequestBody CreateClaimRequest request, Authentication auth) {
        return claimService.createClaim(request, auth);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('CLAIMANT', 'STAFF', 'MANAGER')")
    public Claim getClaim(@PathVariable UUID id, Authentication auth) {
        // A claimant asking for someone else's claim gets 404, same as the documents and RFI endpoints.
        return claimService.getClaimForUser(id, auth);
    }

    @PutMapping("/{id}/assign")
    @PreAuthorize("hasAnyRole('STAFF', 'MANAGER')")
    public Claim assignClaim(@PathVariable UUID id, @Valid @RequestBody AssignClaimRequest request, Authentication auth) {
        return claimService.assignClaim(id, request.officerId(), auth);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('STAFF', 'MANAGER')")
    public Claim updateClaim(@PathVariable UUID id, @Valid @RequestBody UpdateClaimRequest request, Authentication auth) {
        return claimService.updateClaim(id, request, auth);
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('CLAIMANT', 'STAFF', 'MANAGER')")
    public List<Claim> getClaims(
            @RequestParam(required = false) String marketCode,
            @RequestParam(required = false) String claimantId,
            @RequestParam(required = false) ClaimStatus status,
            Authentication auth) {
        String scopedClaimantId = ClaimService.isClaimant(auth) ? auth.getName() : claimantId;
        return claimService.getClaims(marketCode, scopedClaimantId, status);
    }

    
}