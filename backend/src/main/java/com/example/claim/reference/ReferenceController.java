package com.example.claim.reference;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/reference")
@RequiredArgsConstructor
public class ReferenceController {

    private final MarketRepository marketRepository;
    private final LineOfBusinessRepository lobRepository;

    @GetMapping("/markets")
    public List<Market> getActiveMarkets() {
        return marketRepository.findByActiveTrueOrderByNameAsc();
    }

    @GetMapping("/lobs")
    public List<LineOfBusiness> getActiveLobs() {
        return lobRepository.findByActiveTrueOrderByDisplayNameAsc();
    }
}