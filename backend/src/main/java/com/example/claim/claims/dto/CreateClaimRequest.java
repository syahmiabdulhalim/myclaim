package com.example.claim.claims.dto;

import jakarta.validation.constraints.NotBlank;
import java.util.Map;

public record CreateClaimRequest(
    @NotBlank String marketCode,
    @NotBlank String lobCode,
    @NotBlank String policyNumber,
    @NotBlank String claimantId,
    @NotBlank String description,
    Map<String, Object> incidentDetails
) {}