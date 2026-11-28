package com.example.claim.claims.dto;

import java.math.BigDecimal;

public record UpdateClaimRequest(
    String status,
    BigDecimal estimatedReserve,
    BigDecimal settledAmount
) {}