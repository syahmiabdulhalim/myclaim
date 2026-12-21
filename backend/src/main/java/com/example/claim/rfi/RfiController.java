package com.example.claim.rfi;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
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
public class RfiController {

    private final RfiService rfiService;

    public record CreateRfiRequest(@NotBlank String question) {}
    public record RespondRfiRequest(@NotBlank String response) {}

    @GetMapping("/{claimId}/rfis")
    @PreAuthorize("hasAnyRole('CLAIMANT', 'STAFF', 'MANAGER')")
    public List<InformationRequest> listRfis(@PathVariable UUID claimId, Authentication auth) {
        return rfiService.getByClaimId(claimId, auth);
    }

    @PostMapping("/{claimId}/rfis")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('STAFF', 'MANAGER')")
    public InformationRequest createRfi(@PathVariable UUID claimId, @Valid @RequestBody CreateRfiRequest req, Authentication auth) {
        return rfiService.createRfi(claimId, auth.getName(), req.question());
    }

    @PutMapping("/rfis/{rfiId}/respond")
    @PreAuthorize("hasAnyRole('CLAIMANT', 'MANAGER')")
    public InformationRequest respondRfi(@PathVariable UUID rfiId, @Valid @RequestBody RespondRfiRequest req, Authentication auth) {
        return rfiService.respondRfi(rfiId, req.response(), auth);
    }


}