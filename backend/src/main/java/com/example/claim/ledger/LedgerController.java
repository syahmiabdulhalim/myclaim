package com.example.claim.ledger;

import com.example.claim.claims.ClaimService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/claims/{claimId}/transactions")
@RequiredArgsConstructor
public class LedgerController {

    private final ClaimService claimService;
    private final LedgerService ledgerService;

    public record LedgerEntryRequest(
        @NotNull TransactionType type,
        @NotNull BigDecimal amount,
        @Size(max = 500) String note,
        @NotNull UUID idempotencyKey
    ) {}

    @GetMapping
    @PreAuthorize("hasAnyRole('CLAIMANT', 'STAFF', 'MANAGER')")
    public List<ClaimTransaction> list(@PathVariable UUID claimId, Authentication auth) {
        claimService.getClaimForUser(claimId, auth);
        return ledgerService.history(claimId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('STAFF', 'MANAGER')")
    public ClaimTransaction post(@PathVariable UUID claimId, @Valid @RequestBody LedgerEntryRequest req, Authentication auth) {
        return claimService.postTransaction(claimId, req.type(), req.amount(), req.note(), req.idempotencyKey(), auth);
    }
}
