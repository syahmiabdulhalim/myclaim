package com.example.claim.claims;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Entity
@Table(name = "claims")
@Getter
@Setter
@NoArgsConstructor
public class Claim {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "claim_number", nullable = false, unique = true, length = 32)
    private String claimNumber;

    @Column(name = "market_code", nullable = false, length = 10)
    private String marketCode;

    @Column(name = "lob_code", nullable = false, length = 32)
    private String lobCode;

    @Column(name = "policy_number", nullable = false, length = 64)
    private String policyNumber;

    @Column(name = "claimant_id", nullable = false, length = 64)
    private String claimantId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @Column(name = "incident_date")
    private LocalDate incidentDate;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "incident_details", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> incidentDetails = new HashMap<>();

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private ClaimStatus status;

    @Version
    @Column(nullable = false)
    private Long version;  

    @Column(name = "assigned_officer_id", length = 64)
    private String assignedOfficerId;

    @Column(name = "estimated_reserve", nullable = false, precision = 14, scale = 2)
    private BigDecimal estimatedReserve = BigDecimal.ZERO;

    @Column(name = "settled_amount", nullable = false, precision = 14, scale = 2)
    private BigDecimal settledAmount = BigDecimal.ZERO; 

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    @Column(name = "sla_due_at")
    private Instant slaDueAt;

    /** Review time left when the claim went to PENDING_INFO; null while the clock runs. */
    @Column(name = "sla_paused_seconds")
    private Long slaPausedSeconds;

    @Column(name = "priority", nullable = false)
    private String priority = "NORMAL";

    @Column(name = "triage_score", nullable = false)
    private int triageScore;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "triage_reasons", nullable = false, columnDefinition = "jsonb")
    private List<String> triageReasons = new ArrayList<>();

    // Every status change (here, RfiService, anywhere) restarts the SLA clock for the new stage,
    // except waiting on the claimant: PENDING_INFO stops the clock and the reply resumes it where it was.
    public void setStatus(ClaimStatus status) {
        if (status == this.status) {
            return;
        }
        if (status == ClaimStatus.PENDING_INFO) {
            slaPausedSeconds = slaDueAt == null ? null : java.time.Duration.between(Instant.now(), slaDueAt).getSeconds();
            slaDueAt = null;
        } else if (this.status == ClaimStatus.PENDING_INFO && slaPausedSeconds != null) {
            slaDueAt = Instant.now().plusSeconds(slaPausedSeconds); // may already be past: overdue stays overdue
            slaPausedSeconds = null;
        } else {
            slaDueAt = ClaimService.calculateSlaDueAt(status, priority);
            slaPausedSeconds = null;
        }
        this.status = status;
    }

    @PrePersist
    protected void onCreate() {
        OffsetDateTime now = OffsetDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = OffsetDateTime.now();
    }
}