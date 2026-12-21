package com.example.claim.claims;

import com.example.claim.audit.AuditService;
import com.example.claim.claims.dto.CreateClaimRequest;
import com.example.claim.claims.dto.UpdateClaimRequest;
import com.example.claim.reference.LineOfBusinessRepository;
import com.example.claim.ledger.ClaimTransaction;
import com.example.claim.ledger.LedgerService;
import com.example.claim.ledger.TransactionType;
import com.example.claim.policies.Policy;
import com.example.claim.policies.PolicyRepository;
import com.example.claim.reference.MarketRepository;
import com.example.claim.users.MarketScope;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ClaimService {

    private final ClaimRepository claimRepository;
    private final MarketRepository marketRepository;
    private final LineOfBusinessRepository lobRepository;
    private final AuditService auditService;
    private final PolicyRepository policyRepository;
    private final LedgerService ledgerService;
    private final MarketScope marketScope;

    @Transactional
    public Claim createClaim(CreateClaimRequest request, Authentication auth) {
        String marketCode = request.marketCode().toUpperCase();
        String lobCode = request.lobCode().toUpperCase();

        if (!marketRepository.existsById(marketCode)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid market code: " + marketCode);
        }
        if (!lobRepository.existsById(lobCode)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid line of business: " + lobCode);
        }

        if (!MarketScope.allows(marketScope.of(auth), marketCode)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not work in market " + marketCode);
        }
        // Claimants can only file for themselves; staff/managers may file on a claimant's behalf.
        String claimantId = isClaimant(auth) ? auth.getName() : request.claimantId();
        validateCoverage(request.policyNumber().trim(), claimantId, marketCode, lobCode, request.incidentDate());

        Claim claim = new Claim();
        claim.setClaimNumber("CLM-" + marketCode + "-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        claim.setMarketCode(marketCode);
        claim.setLobCode(lobCode);
        claim.setPolicyNumber(request.policyNumber().trim());
        claim.setClaimantId(claimantId);
        claim.setIncidentDate(request.incidentDate());
        claim.setDescription(request.description());
        claim.setIncidentDetails(request.incidentDetails() != null ? request.incidentDetails() : new HashMap<>());
        applyTriage(claim, OffsetDateTime.now()); // before setStatus, so a HIGH claim gets the shorter first SLA
        claim.setStatus(ClaimStatus.SUBMITTED);

        Claim savedClaim = claimRepository.save(claim);
        auditService.log(savedClaim.getId(), "CREATE", auth.getName(), null, "SUBMITTED", "Claim created");

        return savedClaim;
    }

    @Transactional(readOnly = true)
    public org.springframework.data.domain.Page<Claim> queue(ClaimQueue filter, Set<String> markets, int page, int size) {
        return claimRepository.findAll(filter.where(java.time.Instant.now()).and(inMarkets(markets)), filter.page(page, size));
    }

    /** Empty = no limit, as in MarketScope. */
    static org.springframework.data.jpa.domain.Specification<Claim> inMarkets(Set<String> markets) {
        return (root, q, cb) -> markets.isEmpty() ? cb.conjunction() : root.get("marketCode").in(markets);
    }

    @Transactional(readOnly = true)
    public Claim getClaimById(UUID id) {
        return claimRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Claim not found: " + id));
    }

    /** Loads a claim the caller may see: claimants only their own, staff only their markets (404 otherwise, so ids don't leak). */
    public Claim getClaimForUser(UUID id, Authentication auth) {
        Claim claim = getClaimById(id);
        if (isClaimant(auth) ? !claim.getClaimantId().equals(auth.getName())
                             : !MarketScope.allows(marketScope.of(auth), claim.getMarketCode())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Claim not found: " + id);
        }
        return claim;
    }

    public static boolean isClaimant(Authentication auth) {
        return auth.getAuthorities().stream().anyMatch(a -> "ROLE_CLAIMANT".equals(a.getAuthority()));
    }

    /**
     * One page of claims for the manager overview and the claimant's own list: every status, narrowed by market
     * and claimant, in the database. Claimants are scoped to themselves by the controller.
     */
    @Transactional(readOnly = true)
    public org.springframework.data.domain.Page<Claim> list(String marketCode, String claimantId, ClaimStatus status,
                                                            Set<String> markets, String sort, int page, int size) {
        ClaimQueue filter = new ClaimQueue(null, status == null ? "ALL" : status.name(), null, false, false, sort);
        org.springframework.data.jpa.domain.Specification<Claim> where = filter.where(java.time.Instant.now()).and(inMarkets(markets));
        if (marketCode != null && !marketCode.isBlank()) {
            where = where.and((root, q, cb) -> cb.equal(cb.upper(root.get("marketCode")), marketCode.trim().toUpperCase()));
        }
        if (claimantId != null && !claimantId.isBlank()) {
            where = where.and((root, q, cb) -> cb.equal(root.get("claimantId"), claimantId));
        }
        return claimRepository.findAll(where, filter.page(page, size));
    }

    @Transactional
    public Claim assignClaim(UUID id, String officerId, Authentication auth) {
        Claim claim = getClaimForUser(id, auth);
        ClaimStatus fromStatus = claim.getStatus();
        validateTransition(fromStatus, ClaimStatus.ASSIGNED);
        if (!MarketScope.allows(marketScope.ofOfficer(officerId), claim.getMarketCode())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Officer " + officerId + " does not work in market " + claim.getMarketCode());
        }

        claim.setAssignedOfficerId(officerId);
        claim.setStatus(ClaimStatus.ASSIGNED);
        Claim savedClaim = claimRepository.save(claim);
        auditService.log(savedClaim.getId(), "CLAIM_ASSIGNED", auth.getName(), fromStatus.name(), savedClaim.getStatus().name(), "Assigned to " + officerId);
        return savedClaim;
    }

    @Transactional
    public Claim updateClaim(UUID id, UpdateClaimRequest request, Authentication auth) {
        Claim claim = getClaimForUser(id, auth);
        ClaimStatus fromStatus = claim.getStatus();

        if (request.status() != null && !request.status().isBlank()) {
            ClaimStatus targetStatus = parseStatus(request.status());
            validateTransition(fromStatus, targetStatus);
            checkMoneyBeforeTransition(claim, targetStatus);
            if (targetStatus == ClaimStatus.SETTLED || targetStatus == ClaimStatus.REJECTED) {
                ledgerService.releaseOutstanding(claim, auth.getName(), "Unpaid reserve released when the claim was " + targetStatus.name().toLowerCase());
            }
            claim.setStatus(targetStatus);
        }
        Claim savedClaim = claimRepository.save(claim);
        auditService.log(savedClaim.getId(), "STATUS_UPDATED", auth.getName(), fromStatus.name(), savedClaim.getStatus().name(), "Claim updated");
        return savedClaim;
    }

    /** Reserve and payment changes go only through the ledger, never by overwriting the claim's totals. */
    @Transactional
    public ClaimTransaction postTransaction(UUID id, TransactionType type, BigDecimal amount, String note,
                                            UUID idempotencyKey, Authentication auth) {
        Claim claim = getClaimForUser(id, auth);
        ClaimTransaction tx = ledgerService.post(claim, type, amount, note, idempotencyKey, auth.getName());
        if (type == TransactionType.RESERVE) {
            applyTriage(claim, claim.getCreatedAt());
        }
        claimRepository.save(claim);
        return tx;
    }

    /** Scores the claim as of when it was filed; reserve-based rules use its current reserve. */
    void applyTriage(Claim claim, OffsetDateTime filedAt) {
        Policy policy = policyRepository.findById(claim.getPolicyNumber()).orElse(null);
        long priorClaims = claimRepository.countByPolicyNumberAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
            claim.getPolicyNumber(), filedAt.minusYears(1), filedAt);
        Triage.Result result = Triage.score(policy, claim.getIncidentDate(), filedAt.toLocalDate(),
            priorClaims, claim.getEstimatedReserve());

        boolean escalated = "HIGH".equals(result.priority()) && !"HIGH".equals(claim.getPriority());
        claim.setTriageScore(result.score());
        claim.setTriageReasons(new java.util.ArrayList<>(result.reasons()));
        claim.setPriority(result.priority());
        // Escalation mid-stage pulls the deadline in (never pushes it out); de-escalation waits for the next stage.
        if (escalated && claim.getSlaDueAt() != null) {
            Instant highDue = calculateSlaDueAt(claim.getStatus(), "HIGH");
            if (highDue != null && highDue.isBefore(claim.getSlaDueAt())) {
                claim.setSlaDueAt(highDue);
            }
        }
        // Paused (PENDING_INFO, only reached from IN_REVIEW): cap the saved time left at the HIGH IN_REVIEW window.
        if (escalated && claim.getSlaPausedSeconds() != null) {
            long highSeconds = java.time.Duration.between(Instant.now(), calculateSlaDueAt(ClaimStatus.IN_REVIEW, "HIGH")).getSeconds();
            claim.setSlaPausedSeconds(Math.min(claim.getSlaPausedSeconds(), highSeconds));
        }
    }

    private void checkMoneyBeforeTransition(Claim claim, ClaimStatus target) {
        if (target == ClaimStatus.APPROVED && claim.getEstimatedReserve().signum() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Set a reserve before approving the claim");
        }
        if (target == ClaimStatus.SETTLED && claim.getSettledAmount().signum() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Record a payment before settling the claim");
        }
    }

    void validateCoverage(String policyNumber, String claimantId, String marketCode, String lobCode, LocalDate incidentDate) {
        java.time.ZoneId zone = marketRepository.findById(marketCode)
            .map(m -> java.time.ZoneId.of(m.getTimeZone()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid market code: " + marketCode));
        if (incidentDate.isAfter(LocalDate.now(zone))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Incident date cannot be in the future");
        }
        // Same message for "missing" and "someone else's" so claimants can't probe other people's policy numbers.
        Policy policy = policyRepository.findById(policyNumber)
            .filter(p -> p.getHolderId().equals(claimantId))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Policy " + policyNumber + " not found for claimant " + claimantId));
        if (!policy.getMarketCode().equals(marketCode) || !policy.getLobCode().equals(lobCode)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Policy " + policyNumber + " covers " + policy.getLobCode() + " in " + policy.getMarketCode()
                    + ", not " + lobCode + " in " + marketCode);
        }
        if (!policy.covers(incidentDate)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Incident date " + incidentDate + " is outside the policy period "
                    + policy.getEffectiveFrom() + " to " + policy.getEffectiveTo());
        }
    }

    private ClaimStatus parseStatus(String status) {
        try {
            return ClaimStatus.valueOf(status.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown claim status: " + status);
        }
    }

    private void validateTransition(ClaimStatus current, ClaimStatus target) {
        if (!current.canTransitionTo(target)) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Invalid status transition from " + current + " to " + target
                    + ". Allowed: " + current.allowedTransitions()
            );
        }
    }

    static Instant calculateSlaDueAt(ClaimStatus status, String priority) {
        if (status == ClaimStatus.SETTLED || status == ClaimStatus.REJECTED) {
            return null;
        }
        long baseHours = switch (status) {
            case SUBMITTED -> 24;
            case ASSIGNED -> 48;
            case IN_REVIEW -> 72;
            case APPROVED -> 48;
            default -> 72;
        };
        if ("HIGH".equalsIgnoreCase(priority)) {
            baseHours = Math.max(12, baseHours / 2);
        }
        return Instant.now().plus(baseHours, java.time.temporal.ChronoUnit.HOURS);
    }
    
}