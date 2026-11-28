package com.example.claim.rfi;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/claims")
@RequiredArgsConstructor
public class RfiController {

    private final RfiService rfiService;

    public record CreateRfiRequest(@NotBlank String requestedBy, @NotBlank String question) {}
    public record RespondRfiRequest(@NotBlank String response) {}

    @GetMapping("/{claimId}/rfis")
    public List<InformationRequest> getRfis(@PathVariable UUID claimId) {
        return rfiService.getByClaimId(claimId);
    }

    @PostMapping("/{claimId}/rfis")
    @ResponseStatus(HttpStatus.CREATED)
    public InformationRequest createRfi(@PathVariable UUID claimId, @Valid @RequestBody CreateRfiRequest req) {
        return rfiService.createRfi(claimId, req.requestedBy(), req.question());
    }

    @PutMapping("/rfis/{rfiId}/respond")
    public InformationRequest respondRfi(@PathVariable UUID rfiId, @Valid @RequestBody RespondRfiRequest req) {
        return rfiService.respondRfi(rfiId, req.response());
    }
}