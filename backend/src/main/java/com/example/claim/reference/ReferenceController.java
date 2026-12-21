package com.example.claim.reference;

import com.example.claim.users.MarketScope;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/v1/reference")
@RequiredArgsConstructor
public class ReferenceController {

    private final MarketRepository marketRepository;
    private final LineOfBusinessRepository lobRepository;
    private final MarketScope marketScope;

    /** mine=true: only the caller's markets, for pickers. Without it, every market (managers granting markets need them all). */
    @GetMapping("/markets")
    public List<Market> getActiveMarkets(@RequestParam(defaultValue = "false") boolean mine, Authentication auth) {
        List<Market> all = marketRepository.findByActiveTrueOrderByNameAsc();
        if (!mine) return all;
        Set<String> scope = marketScope.of(auth);
        return all.stream().filter(m -> MarketScope.allows(scope, m.getCode())).toList();
    }

    @GetMapping("/lobs")
    public List<LineOfBusiness> getActiveLobs() {
        return lobRepository.findByActiveTrueOrderByDisplayNameAsc();
    }
}