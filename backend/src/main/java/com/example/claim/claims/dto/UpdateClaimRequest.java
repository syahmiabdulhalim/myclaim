package com.example.claim.claims.dto;

/** Status only: reserve and payment amounts change through the ledger (POST /claims/{id}/transactions). */
public record UpdateClaimRequest(
    String status
) {}
