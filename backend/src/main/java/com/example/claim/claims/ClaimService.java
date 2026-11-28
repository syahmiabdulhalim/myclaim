package com.example.claim.claims;

import com.example.claim.claims.dto.CreateClaimRequest;
import com.example.claim.claims.dto.UpdateClaimRequest;
import com.example.claim.reference.LineOfBusinessRepository;
import com.example.claim.reference.MarketRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ClaimService {

    private final ClaimRepository claimRepository;
    private final MarketRepository marketRepository;
    private final LineOfBusinessRepository lobRepository;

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
        claim.setStatus("SUBMITTED");

        return claimRepository.save(claim);
    }

    @Transactional(readOnly = true)
    public List<Claim> getClaims(String marketCode, String status, String assignedOfficerId, String claimantId) {
        return claimRepository.findFiltered(marketCode, status, assignedOfficerId, claimantId);
    }

    @Transactional(readOnly = true)
    public Claim getClaimById(UUID id) {
        return claimRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Claim not found: " + id));
    }

    @Transactional
    public Claim assignClaim(UUID id, String officerId) {
        Claim claim = getClaimById(id);
        claim.setAssignedOfficerId(officerId);
        claim.setStatus("ASSIGNED");
        return claimRepository.save(claim);
    }

    @Transactional
    public Claim updateClaim(UUID id, UpdateClaimRequest request) {
        Claim claim = getClaimById(id);
        if (request.status() != null && !request.status().isBlank()) {
            claim.setStatus(request.status().toUpperCase());
        }
        if (request.estimatedReserve() != null) {
            claim.setEstimatedReserve(request.estimatedReserve());
        }
        if (request.settledAmount() != null) {
            claim.setSettledAmount(request.settledAmount());
        }
        return claimRepository.save(claim);
    }
}