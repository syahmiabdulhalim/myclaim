package com.example.claim.reference;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LineOfBusinessRepository extends JpaRepository<LineOfBusiness, String> {
    List<LineOfBusiness> findByActiveTrueOrderByDisplayNameAsc();
}