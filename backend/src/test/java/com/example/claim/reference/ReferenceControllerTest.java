package com.example.claim.reference;

import com.example.claim.users.MarketScope;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;

import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ReferenceControllerTest {

    @Mock private MarketRepository marketRepository;
    @Mock private LineOfBusinessRepository lobRepository;
    @Mock private MarketScope marketScope;
    @InjectMocks private ReferenceController controller;

    private final Authentication staff = new UsernamePasswordAuthenticationToken("staff-my", null, List.of());

    private static Market market(String code) {
        Market m = new Market();
        m.setCode(code);
        return m;
    }

    private List<String> codes(List<Market> markets) {
        return markets.stream().map(Market::getCode).toList();
    }

    @Test
    void mineKeepsOnlyTheCallersMarkets() {
        when(marketRepository.findByActiveTrueOrderByNameAsc()).thenReturn(List.of(market("MY"), market("SG"), market("TH")));
        when(marketScope.of(staff)).thenReturn(Set.of("MY", "TH"));
        assertEquals(List.of("MY", "TH"), codes(controller.getActiveMarkets(true, staff)));
    }

    @Test
    void mineWithNoScopeMeansEveryMarket() {
        when(marketRepository.findByActiveTrueOrderByNameAsc()).thenReturn(List.of(market("MY"), market("SG")));
        when(marketScope.of(staff)).thenReturn(Set.of());
        assertEquals(List.of("MY", "SG"), codes(controller.getActiveMarkets(true, staff)));
    }

    @Test
    void withoutMineEveryMarketIsListed() {
        when(marketRepository.findByActiveTrueOrderByNameAsc()).thenReturn(List.of(market("MY"), market("SG")));
        assertEquals(List.of("MY", "SG"), codes(controller.getActiveMarkets(false, staff)));
    }
}
