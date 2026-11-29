package com.example.claim.claims;

import com.example.claim.claims.dto.AssignClaimRequest;
import com.example.claim.claims.dto.CreateClaimRequest;
import com.example.claim.claims.dto.UpdateClaimRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;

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
    public Claim createClaim(@Valid @RequestBody CreateClaimRequest request) {
        return claimService.createClaim(request);
    }

    @PutMapping("/{id}/assign")
    @PreAuthorize("hasAnyRole('STAFF', 'MANAGER')")
    public Claim assignClaim(@PathVariable UUID id, @Valid @RequestBody AssignClaimRequest request) {
        return claimService.assignClaim(id, request.officerId());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('STAFF', 'MANAGER')")
    public Claim updateClaim(@PathVariable UUID id, @Valid @RequestBody UpdateClaimRequest request) {
        return claimService.updateClaim(id, request);
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('CLAIMANT', 'STAFF', 'MANAGER')")
    public List<Claim> getClaims(
            @RequestParam(required = false) String marketCode,
            @RequestParam(required = false) String claimantId,
            @RequestParam(required = false) ClaimStatus status) {
        return claimService.getClaims(marketCode, claimantId, status);
    }

    
}