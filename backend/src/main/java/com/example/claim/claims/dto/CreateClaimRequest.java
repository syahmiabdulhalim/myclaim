package com.example.claim.claims.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.util.Map;

public record CreateClaimRequest(
    @NotBlank String marketCode,
    @NotBlank String lobCode,
    @NotBlank String policyNumber,
    @NotBlank String claimantId,
    @NotBlank String description,
    @NotNull LocalDate incidentDate,
    Map<String, Object> incidentDetails
) {}