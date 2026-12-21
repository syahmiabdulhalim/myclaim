package com.example.claim.analytics;

import com.example.claim.claims.Claim;
import com.example.claim.claims.ClaimRepository;
import com.example.claim.claims.ClaimStatus;
import com.example.claim.reference.Market;
import com.example.claim.reference.MarketRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/analytics")
@RequiredArgsConstructor
public class AnalyticsController {

    private final ClaimRepository claimRepository;
    private final MarketRepository marketRepository;
    private final com.example.claim.users.MarketScope marketScope;
    private final com.example.claim.events.DashboardStream dashboardStream;

    /** Server-sent events: a "claim" event each time a claim in the manager's markets changes. */
    @GetMapping(path = "/stream", produces = org.springframework.http.MediaType.TEXT_EVENT_STREAM_VALUE)
    @PreAuthorize("hasRole('MANAGER')")
    public org.springframework.web.servlet.mvc.method.annotation.SseEmitter stream(org.springframework.security.core.Authentication auth) {
        return dashboardStream.subscribe(marketScope.of(auth));
    }

    public record AnalyticsSummary(
        long totalClaims,
        long openClaims,
        long settledClaims,
        long overdueClaims,
        BigDecimal totalReserveUsd,
        BigDecimal totalSettledUsd,
        Map<String, Long> claimsByStatus,
        Map<String, Long> claimsByMarket
    ) {}

    @GetMapping("/summary")
    @PreAuthorize("hasRole('MANAGER')")
    public AnalyticsSummary getSummary(org.springframework.security.core.Authentication auth) {
        java.util.Set<String> markets = marketScope.of(auth);
        List<Claim> all = claimRepository.findAll().stream()
            .filter(c -> com.example.claim.users.MarketScope.allows(markets, c.getMarketCode()))
            .toList();
        Map<String, BigDecimal> fxMap = marketRepository.findAll().stream()
            .collect(Collectors.toMap(Market::getCode, Market::getFxRateToUsd));

        long open = all.stream()
            .filter(c -> c.getStatus() != ClaimStatus.SETTLED && c.getStatus() != ClaimStatus.REJECTED)
            .count();

        long settled = all.stream()
            .filter(c -> c.getStatus() == ClaimStatus.SETTLED)
            .count();

        BigDecimal totalReserveUsd = all.stream()
            .filter(c -> c.getEstimatedReserve() != null)
            // Outstanding = reserve not yet paid; counting the full reserve would double-count settled money.
            .map(c -> c.getEstimatedReserve().subtract(c.getSettledAmount()).multiply(fxMap.getOrDefault(c.getMarketCode(), BigDecimal.ONE)))
            .reduce(BigDecimal.ZERO, BigDecimal::add)
            .setScale(2, java.math.RoundingMode.HALF_UP);

        BigDecimal totalSettledUsd = all.stream()
            .filter(c -> c.getSettledAmount() != null)
            .map(c -> c.getSettledAmount().multiply(fxMap.getOrDefault(c.getMarketCode(), BigDecimal.ONE)))
            .reduce(BigDecimal.ZERO, BigDecimal::add)
            .setScale(2, java.math.RoundingMode.HALF_UP);

        Map<String, Long> byStatus = all.stream()
            .collect(Collectors.groupingBy(c -> c.getStatus().name(), Collectors.counting()));

        Map<String, Long> byMarket = all.stream()
            .collect(Collectors.groupingBy(Claim::getMarketCode, Collectors.counting()));

        Instant now = Instant.now();
        long overdue = all.stream()
            .filter(c -> c.getStatus() != ClaimStatus.SETTLED && c.getStatus() != ClaimStatus.REJECTED)
            .filter(c -> c.getSlaDueAt() != null && c.getSlaDueAt().isBefore(now))
            .count();

        return new AnalyticsSummary(
            all.size(), open, settled, overdue, totalReserveUsd, totalSettledUsd, byStatus, byMarket
        );
    }

    
}