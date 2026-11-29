package com.example.claim.claims;

import com.example.claim.audit.AuditService;
import com.example.claim.claims.dto.CreateClaimRequest;
import com.example.claim.claims.dto.UpdateClaimRequest;
import com.example.claim.reference.LineOfBusinessRepository;
import com.example.claim.reference.MarketRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ClaimService {

    private final ClaimRepository claimRepository;
    private final MarketRepository marketRepository;
    private final LineOfBusinessRepository lobRepository;
    private final AuditService auditService;

    @Transactional
    public Claim createClaim(CreateClaimRequest request) {
        String marketCode = request.marketCode().toUpperCase();
        String lobCode = request.lobCode().toUpperCase();

        if (!marketRepository.existsById(marketCode)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid market code: " + marketCode);
        }
        if (!lobRepository.existsById(lobCode)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid line of business: " + lobCode);
        }

        Claim claim = new Claim();
        claim.setClaimNumber("CLM-" + marketCode + "-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        claim.setMarketCode(marketCode);
        claim.setLobCode(lobCode);
        claim.setPolicyNumber(request.policyNumber());
        claim.setClaimantId(request.claimantId());
        claim.setDescription(request.description());
        claim.setIncidentDetails(request.incidentDetails() != null ? request.incidentDetails() : new HashMap<>());
        claim.setStatus(ClaimStatus.SUBMITTED);

        Claim savedClaim = claimRepository.save(claim);
        auditService.log(savedClaim.getId(), "CREATE", savedClaim.getClaimantId(), null, "SUBMITTED", "Claim created");

        return savedClaim;
    }

    @Transactional(readOnly = true)
    public List<Claim> getClaims(String marketCode, String status, String assignedOfficerId, String claimantId) {
        ClaimStatus parsedStatus = (status != null && !status.isBlank()) ? parseStatus(status) : null;
        return claimRepository.findFiltered(marketCode, parsedStatus, assignedOfficerId, claimantId);
    }

    @Transactional(readOnly = true)
    public Claim getClaimById(UUID id) {
        return claimRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Claim not found: " + id));
    }@Transactional(readOnly = true)
    public List<Claim> getClaims(String marketCode, String claimantId, ClaimStatus status) {
        return claimRepository.findAll().stream()
            .filter(c -> marketCode == null || marketCode.isBlank() || marketCode.equalsIgnoreCase(c.getMarketCode()))
            .filter(c -> claimantId == null || claimantId.isBlank() || claimantId.equals(c.getClaimantId()))
            .filter(c -> status == null || status == c.getStatus())
            .sorted(java.util.Comparator.comparing(
                Claim::getSlaDueAt,
                java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())
            ))
            .toList();
    }

    @Transactional
    public Claim assignClaim(UUID id, String officerId) {
        Claim claim = getClaimById(id);
        validateTransition(claim.getStatus(), ClaimStatus.ASSIGNED);

        claim.setAssignedOfficerId(officerId);
        claim.setStatus(ClaimStatus.ASSIGNED);
        Claim savedClaim = claimRepository.save(claim);
        auditService.log(savedClaim.getId(), "CLAIM_ASSIGNED", officerId, claim.getStatus().name(), savedClaim.getStatus().name(), "Picked up by officer");
        return savedClaim;
    }

    @Transactional
    public Claim updateClaim(UUID id, UpdateClaimRequest request) {
        Claim claim = getClaimById(id);

        if (request.status() != null && !request.status().isBlank()) {
            ClaimStatus targetStatus = parseStatus(request.status());
            validateTransition(claim.getStatus(), targetStatus);
            claim.setStatus(targetStatus);
        }
        if (request.estimatedReserve() != null) {
            claim.setEstimatedReserve(request.estimatedReserve());
        }
        if (request.settledAmount() != null) {
            claim.setSettledAmount(request.settledAmount());
        }
        Claim savedClaim = claimRepository.save(claim);
        auditService.log(savedClaim.getId(), "STATUS_UPDATED", savedClaim.getAssignedOfficerId() != null ? savedClaim.getAssignedOfficerId() : "SYSTEM", claim.getStatus().name(), savedClaim.getStatus().name(), "Claim updated");
        return savedClaim;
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

    private Instant calculateSlaDueAt(ClaimStatus status, String priority) {
        if (status == ClaimStatus.SETTLED || status == ClaimStatus.REJECTED) {
            return null;
        }
        long baseHours = switch (status) {
            case SUBMITTED -> 24;
            case ASSIGNED -> 48;
            case IN_REVIEW -> 72;
            case PENDING_INFO -> 120;
            case APPROVED -> 48;
            default -> 72;
        };
        if ("HIGH".equalsIgnoreCase(priority)) {
            baseHours = Math.max(12, baseHours / 2);
        }
        return Instant.now().plus(baseHours, java.time.temporal.ChronoUnit.HOURS);
    }
    
}