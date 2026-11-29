package com.example.claim.analytics;

import com.example.claim.claims.Claim;
import com.example.claim.claims.ClaimRepository;
import com.example.claim.claims.ClaimStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/analytics")
@RequiredArgsConstructor
public class AnalyticsController {

    private final ClaimRepository claimRepository;

    public record AnalyticsSummary(
        long totalClaims,
        long openClaims,
        long settledClaims,
        BigDecimal totalReserve,
        BigDecimal totalSettled,
        Map<String, Long> claimsByStatus,
        Map<String, Long> claimsByMarket
    ) {}

    @GetMapping("/summary")
    @PreAuthorize("hasRole('MANAGER')")
    public AnalyticsSummary getSummary() {
        List<Claim> all = claimRepository.findAll();

        long open = all.stream()
            .filter(c -> c.getStatus() != ClaimStatus.SETTLED && c.getStatus() != ClaimStatus.REJECTED)
            .count();

        long settled = all.stream()
            .filter(c -> c.getStatus() == ClaimStatus.SETTLED)
            .count();

        BigDecimal totalReserve = all.stream()
            .map(Claim::getEstimatedReserve)
            .filter(v -> v != null)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalSettled = all.stream()
            .map(Claim::getSettledAmount)
            .filter(v -> v != null)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Long> byStatus = all.stream()
            .collect(Collectors.groupingBy(c -> c.getStatus().name(), Collectors.counting()));

        Map<String, Long> byMarket = all.stream()
            .collect(Collectors.groupingBy(Claim::getMarketCode, Collectors.counting()));

        return new AnalyticsSummary(
            all.size(), open, settled, totalReserve, totalSettled, byStatus, byMarket
        );
    }
}