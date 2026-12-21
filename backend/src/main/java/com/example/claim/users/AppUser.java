package com.example.claim.users;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "users")
@Getter @Setter
public class AppUser {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true)
    private String username;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Column(nullable = false)
    private String role; // CLAIMANT, STAFF, MANAGER

    @Column(name = "full_name", nullable = false)
    private String fullName;

    /** Where claim updates and password reset links go. Optional: without it, nothing is e-mailed. */
    private String email;

    @Column(nullable = false)
    private boolean enabled = true;

    /** Markets this staff member or manager works in; empty = every market. See MarketScope. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "market_codes", nullable = false, columnDefinition = "jsonb")
    private List<String> marketCodes = new ArrayList<>();

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();
}