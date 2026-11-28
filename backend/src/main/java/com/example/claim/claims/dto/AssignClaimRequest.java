package com.example.claim.claims.dto;

import jakarta.validation.constraints.NotBlank;

public record AssignClaimRequest(
    @NotBlank String officerId
) {}