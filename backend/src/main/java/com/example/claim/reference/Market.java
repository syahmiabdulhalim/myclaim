package com.example.claim.reference;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "markets")
@Getter
@Setter
@NoArgsConstructor
public class Market {

    @Id
    @Column(length = 10)
    private String code;

    @Column(nullable = false, length = 64)
    private String name;

    @Column(name = "currency_code", nullable = false)
    private String currencyCode;

    @Column(name = "fx_rate_to_usd", nullable = false, precision = 12, scale = 6)
    private BigDecimal fxRateToUsd;

    @Column(name = "default_sla_hours", nullable = false)
    private Integer defaultSlaHours;

    /** IANA zone used for the market's "today" (incident dates). */
    @Column(name = "time_zone", nullable = false, length = 64)
    private String timeZone = "UTC";

    @Column(nullable = false)
    private boolean active = true;

    
}