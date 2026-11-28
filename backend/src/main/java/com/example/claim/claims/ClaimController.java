package com.example.claim.claims;

import com.example.claim.claims.dto.AssignClaimRequest;
import com.example.claim.claims.dto.CreateClaimRequest;
import com.example.claim.claims.dto.UpdateClaimRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/claims")
@RequiredArgsConstructor
public class ClaimController {

    private final ClaimService claimService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Claim createClaim(@Valid @RequestBody CreateClaimRequest request) {
        return claimService.createClaim(request);
    }

    @GetMapping
    public List<Claim> getClaims(
        @RequestParam(required = false) String marketCode,
        @RequestParam(required = false) String status,
        @RequestParam(required = false) String assignedOfficerId,
        @RequestParam(required = false) String claimantId
    ) {
        return claimService.getClaims(marketCode, status, assignedOfficerId, claimantId);
    }

    @GetMapping("/{id}")
    public Claim getClaimById(@PathVariable UUID id) {
        return claimService.getClaimById(id);
    }

    @PutMapping("/{id}/assign")
    public Claim assignClaim(@PathVariable UUID id, @Valid @RequestBody AssignClaimRequest request) {
        return claimService.assignClaim(id, request.officerId());
    }

    @PutMapping("/{id}")
    public Claim updateClaim(@PathVariable UUID id, @RequestBody UpdateClaimRequest request) {
        return claimService.updateClaim(id, request);
    }
}