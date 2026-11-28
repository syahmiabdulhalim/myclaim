package com.example.claim.reference;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MarketRepository extends JpaRepository<Market, String> {
    List<Market> findByActiveTrueOrderByNameAsc();
}