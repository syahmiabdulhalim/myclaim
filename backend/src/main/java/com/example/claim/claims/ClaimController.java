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
    private final com.example.claim.users.MarketScope marketScope;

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

    public record QueuePage(List<Claim> items, long total, int page, int size) {}

    /** The staff queue: filtered, sorted and paged in the database, so it holds up past a few hundred claims. */
    @GetMapping("/queue")
    @PreAuthorize("hasAnyRole('STAFF', 'MANAGER')")
    public QueuePage queue(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "OPEN") String status,
            @RequestParam(defaultValue = "false") boolean mine,
            @RequestParam(defaultValue = "false") boolean urgent,
            @RequestParam(defaultValue = "false") boolean high,
            @RequestParam(defaultValue = "sla") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size,
            Authentication auth) {
        var result = claimService.queue(new ClaimQueue(q, status, mine ? auth.getName() : null, urgent, high, sort),
            marketScope.of(auth), page, size);
        return new QueuePage(result.getContent(), result.getTotalElements(), result.getNumber(), result.getSize());
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('CLAIMANT', 'STAFF', 'MANAGER')")
    public QueuePage getClaims(
            @RequestParam(required = false) String marketCode,
            @RequestParam(required = false) String claimantId,
            @RequestParam(required = false) ClaimStatus status,
            @RequestParam(defaultValue = "sla") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size,
            Authentication auth) {
        // A claimant only ever sees their own claims, whatever claimantId they send.
        String scopedClaimantId = ClaimService.isClaimant(auth) ? auth.getName() : claimantId;
        var result = claimService.list(marketCode, scopedClaimantId, status, marketScope.of(auth), sort, page, size);
        return new QueuePage(result.getContent(), result.getTotalElements(), result.getNumber(), result.getSize());
    }

    
}