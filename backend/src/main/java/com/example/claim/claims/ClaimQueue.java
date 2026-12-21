package com.example.claim.claims;

import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * The staff queue's filters, run in the database. Status is ALL, OPEN (anything not settled or rejected) or one
 * status; urgent means open and due within 24 hours, overdue included; q matches claim number, policy, claimant
 * or officer, case-insensitive.
 */
public record ClaimQueue(String q, String status, String officer, boolean urgent, boolean high, String sort) {

    public static final int MAX_PAGE_SIZE = 100;
    private static final List<ClaimStatus> CLOSED = List.of(ClaimStatus.SETTLED, ClaimStatus.REJECTED);

    public ClaimQueue {
        status = status == null || status.isBlank() ? "OPEN" : status.trim().toUpperCase(Locale.ROOT);
        if (!status.equals("OPEN") && !status.equals("ALL")) {
            try { ClaimStatus.valueOf(status); }
            catch (IllegalArgumentException e) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown status: " + status); }
        }
    }

    public Specification<Claim> where(Instant now) {
        return (root, query, cb) -> {
            List<Predicate> all = new ArrayList<>();
            String s = status;
            if (s.equals("OPEN")) all.add(cb.not(root.get("status").in(CLOSED)));
            else if (!s.equals("ALL")) all.add(cb.equal(root.get("status"), ClaimStatus.valueOf(s)));
            if (officer != null) all.add(cb.equal(root.get("assignedOfficerId"), officer));
            if (urgent) {
                all.add(cb.not(root.get("status").in(CLOSED)));
                all.add(cb.lessThanOrEqualTo(root.get("slaDueAt"), now.plus(24, ChronoUnit.HOURS)));
            }
            if (high) all.add(cb.equal(root.get("priority"), "HIGH"));
            if (q != null && !q.isBlank()) {
                String like = "%" + q.trim().toLowerCase(Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
                all.add(cb.or(
                    cb.like(cb.lower(root.get("claimNumber")), like, '\\'),
                    cb.like(cb.lower(root.get("policyNumber")), like, '\\'),
                    cb.like(cb.lower(root.get("claimantId")), like, '\\'),
                    cb.like(cb.lower(cb.coalesce(root.get("assignedOfficerId"), "")), like, '\\')));
            }
            return cb.and(all.toArray(Predicate[]::new));
        };
    }

    /** Ties fall back to the claim number so pages never shuffle rows between requests. */
    public Pageable page(int page, int size) {
        Sort order = switch (sort == null ? "sla" : sort) {
            case "triage" -> Sort.by(Sort.Order.desc("triageScore"), Sort.Order.asc("slaDueAt").nullsLast());
            case "newest" -> Sort.by(Sort.Order.desc("createdAt"));
            // Closed claims have no deadline, so they sink to the bottom.
            default -> Sort.by(Sort.Order.asc("slaDueAt").nullsLast());
        };
        return PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, MAX_PAGE_SIZE), order.and(Sort.by("claimNumber")));
    }
}
