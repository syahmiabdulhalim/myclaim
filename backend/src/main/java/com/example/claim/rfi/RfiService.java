package com.example.claim.rfi;

import com.example.claim.audit.AuditService;
import com.example.claim.claims.Claim;
import com.example.claim.claims.ClaimRepository;
import com.example.claim.claims.ClaimService;
import com.example.claim.claims.ClaimStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RfiService {

    private final InformationRequestRepository rfiRepository;
    private final ClaimRepository claimRepository;
    private final AuditService auditService;
    private final ClaimService claimService;

    @Transactional(readOnly = true)
    public List<InformationRequest> getByClaimId(UUID claimId, Authentication auth) {
        claimService.getClaimForUser(claimId, auth);
        return rfiRepository.findByClaimIdOrderByCreatedAtDesc(claimId);
    }

    @Transactional
    public InformationRequest createRfi(UUID claimId, String requestedBy, String question) {
        Claim claim = claimRepository.findById(claimId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Claim not found"));

        if (!claim.getStatus().canTransitionTo(ClaimStatus.PENDING_INFO)) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Cannot request info when claim is " + claim.getStatus() + ". Claim must be IN_REVIEW."
            );
        }

        claim.setStatus(ClaimStatus.PENDING_INFO);
        claimRepository.save(claim);

        InformationRequest rfi = new InformationRequest();
        rfi.setClaimId(claimId);
        rfi.setRequestedBy(requestedBy);
        rfi.setQuestion(question);
        rfi.setStatus("OPEN");
        InformationRequest savedRfi = rfiRepository.save(rfi);
        auditService.log(claimId, "RFI_REQUESTED", requestedBy, "IN_REVIEW", "PENDING_INFO", question);
        return savedRfi;
    }

    @Transactional
    public InformationRequest respondRfi(UUID rfiId, String response, Authentication auth) {
        InformationRequest rfi = rfiRepository.findById(rfiId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "RFI not found"));
        Claim claim = claimService.getClaimForUser(rfi.getClaimId(), auth);

        if (!"OPEN".equals(rfi.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "RFI already responded");
        }

        rfi.setResponse(response);
        rfi.setStatus("RESPONDED");
        rfi.setRespondedAt(OffsetDateTime.now());
        rfiRepository.save(rfi);

        if (claim.getStatus().canTransitionTo(ClaimStatus.IN_REVIEW)) {
            claim.setStatus(ClaimStatus.IN_REVIEW);
            claimRepository.save(claim);
            // The reply is what moves the claim back, so it belongs in the claim's history.
            auditService.log(claim.getId(), "RFI_RESPONDED", auth.getName(), "PENDING_INFO", "IN_REVIEW", response);
        }

        return rfi;
    }
}