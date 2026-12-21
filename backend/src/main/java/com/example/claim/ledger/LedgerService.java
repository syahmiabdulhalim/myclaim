package com.example.claim.ledger;

import com.example.claim.audit.AuditService;
import com.example.claim.claims.Claim;
import com.example.claim.claims.ClaimStatus;
import com.example.claim.policies.PolicyRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * Appends ledger rows and keeps the claim's running totals (estimatedReserve = sum of RESERVE rows,
 * settledAmount = sum of PAYMENT rows) in step. Callers save the claim in the same transaction:
 * its @Version makes two concurrent postings on one claim conflict instead of both passing the checks.
 */
@Service
@RequiredArgsConstructor
public class LedgerService {

    private final ClaimTransactionRepository transactionRepository;
    private final PolicyRepository policyRepository;
    private final AuditService auditService;

    public List<ClaimTransaction> history(UUID claimId) {
        return transactionRepository.findByClaimIdOrderByCreatedAtAsc(claimId);
    }

    public ClaimTransaction post(Claim claim, TransactionType type, BigDecimal amount, String note, UUID idempotencyKey, String actor) {
        // Checked before the other rules: a replay must return the original even if the claim has moved on since.
        // Two concurrent first attempts both miss here; the claim's @Version (and the unique index) stops the second.
        ClaimTransaction earlier = transactionRepository.findByClaimIdAndIdempotencyKey(claim.getId(), idempotencyKey).orElse(null);
        if (earlier != null) {
            if (earlier.getType() != type || earlier.getAmount().compareTo(amount) != 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This idempotency key was already used for a different entry (" + earlier.getType() + " " + earlier.getAmount() + ")");
            }
            return earlier;
        }
        if (isClosed(claim.getStatus())) {
            throw badRequest("Claim is " + claim.getStatus() + "; no further reserve or payment entries are allowed");
        }
        if (amount.signum() == 0) {
            throw badRequest("Amount must not be zero");
        }
        if (amount.stripTrailingZeros().scale() > 2) {
            throw badRequest("Amount can have at most 2 decimal places");
        }

        BigDecimal reserve = claim.getEstimatedReserve();
        BigDecimal paid = claim.getSettledAmount();

        switch (type) {
            case RESERVE -> {
                BigDecimal newReserve = reserve.add(amount);
                if (newReserve.compareTo(paid) < 0) {
                    throw badRequest("Reserve cannot drop below the amount already paid (" + paid + ")");
                }
                // Claims filed before policies existed (V9) have no policy, so no sum-insured cap.
                policyRepository.findById(claim.getPolicyNumber())
                    .filter(p -> newReserve.compareTo(p.getSumInsured()) > 0)
                    .ifPresent(p -> {
                        throw badRequest("Reserve " + newReserve + " would exceed the sum insured " + p.getSumInsured());
                    });
                claim.setEstimatedReserve(newReserve);
            }
            case PAYMENT -> {
                if (claim.getStatus() != ClaimStatus.APPROVED) {
                    throw badRequest("Payments can only be made on APPROVED claims");
                }
                if (amount.signum() < 0) {
                    throw badRequest("Payment amount must be positive");
                }
                BigDecimal outstanding = reserve.subtract(paid);
                if (amount.compareTo(outstanding) > 0) {
                    throw badRequest("Payment " + amount + " exceeds the outstanding reserve " + outstanding
                        + "; increase the reserve first");
                }
                claim.setSettledAmount(paid.add(amount));
            }
        }
        return append(claim, type, amount, note, idempotencyKey, actor);
    }

    /** On closing a claim, release whatever reserve was not paid, so a closed claim's reserve equals what it paid. */
    public void releaseOutstanding(Claim claim, String actor, String reason) {
        BigDecimal outstanding = claim.getEstimatedReserve().subtract(claim.getSettledAmount());
        if (outstanding.signum() > 0) {
            claim.setEstimatedReserve(claim.getSettledAmount());
            append(claim, TransactionType.RESERVE, outstanding.negate(), reason, null, actor);
        }
    }

    private ClaimTransaction append(Claim claim, TransactionType type, BigDecimal amount, String note, UUID idempotencyKey, String actor) {
        ClaimTransaction tx = new ClaimTransaction();
        tx.setIdempotencyKey(idempotencyKey);
        tx.setClaimId(claim.getId());
        tx.setType(type);
        tx.setAmount(amount);
        tx.setNote(note);
        tx.setCreatedBy(actor);
        ClaimTransaction saved = transactionRepository.save(tx);
        auditService.log(claim.getId(), type == TransactionType.PAYMENT ? "PAYMENT_MADE" : "RESERVE_CHANGED", actor,
            null, null, amount + (note == null || note.isBlank() ? "" : " — " + note));
        return saved;
    }

    private static boolean isClosed(ClaimStatus status) {
        return status == ClaimStatus.SETTLED || status == ClaimStatus.REJECTED;
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
