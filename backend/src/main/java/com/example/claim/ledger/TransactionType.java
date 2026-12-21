package com.example.claim.ledger;

public enum TransactionType {
    /** Signed change to the claim's reserve (the amount the insurer expects to pay). */
    RESERVE,
    /** Money paid out against the reserve; always positive. */
    PAYMENT
}
