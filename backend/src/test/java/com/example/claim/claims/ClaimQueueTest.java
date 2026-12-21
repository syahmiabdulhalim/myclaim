package com.example.claim.claims;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Set;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

/** Runs the queue filters against PostgreSQL. Each run tags its claims with a fresh policy prefix and searches by it, so seed data never interferes. */
@SpringBootTest
class ClaimQueueTest {

    @Autowired
    private ClaimService service;
    @Autowired
    private ClaimRepository repo;

    private final String tag = "QTEST-" + UUID.randomUUID().toString().substring(0, 6);
    private final Instant now = Instant.now();

    private void claim(String suffix, ClaimStatus status, Integer dueInHours, String officer, String priority, int triage) {
        Claim c = new Claim();
        c.setClaimNumber("CLM-" + tag + "-" + suffix);
        c.setPolicyNumber(tag + "-POL");
        c.setMarketCode("MY");
        c.setLobCode("MOTOR");
        c.setClaimantId("claimant-01");
        c.setDescription("queue test");
        c.setStatus(status);
        c.setSlaDueAt(dueInHours == null ? null : now.plus(dueInHours, ChronoUnit.HOURS));
        c.setAssignedOfficerId(officer);
        c.setPriority(priority);
        c.setTriageScore(triage);
        repo.saveAndFlush(c);
    }

    @BeforeEach
    void seed() {
        claim("A", ClaimStatus.SUBMITTED, 10, null, "HIGH", 30);
        claim("B", ClaimStatus.IN_REVIEW, 72, "staff-01", "NORMAL", 80);
        claim("C", ClaimStatus.ASSIGNED, -5, "staff-02", "NORMAL", 50);
        claim("D", ClaimStatus.SETTLED, null, "staff-01", "NORMAL", 10);
    }

    @AfterEach
    void cleanUp() {
        repo.deleteAll(repo.findAll().stream().filter(c -> c.getPolicyNumber().startsWith(tag)).toList());
    }

    private List<String> run(String status, String officer, boolean urgent, boolean high, String sort) {
        return service.queue(new ClaimQueue(tag.toLowerCase(), status, officer, urgent, high, sort), Set.of(), 0, 25)
            .getContent().stream().map(c -> c.getClaimNumber().substring(c.getClaimNumber().length() - 1)).toList();
    }

    @Test
    void openByDeadlineIsTheDefault() {
        assertEquals(List.of("C", "A", "B"), run(null, null, false, false, null));
    }

    @Test
    void allIncludesClosedLast() {
        assertEquals(List.of("C", "A", "B", "D"), run("ALL", null, false, false, "sla"));
    }

    @Test
    void filtersCombine() {
        assertEquals(List.of("B", "D"), run("ALL", "staff-01", false, false, "sla"));
        assertEquals(List.of("C", "A"), run("OPEN", null, true, false, "sla"));
        assertEquals(List.of("A"), run("ALL", null, false, true, "sla"));
        assertEquals(List.of("C"), run("ASSIGNED", null, false, false, "sla"));
    }

    @Test
    void triageSortsHighestFirst() {
        assertEquals(List.of("B", "C", "A"), run("OPEN", null, false, false, "triage"));
    }

    @Test
    void pagesAndTotals() {
        var first = service.queue(new ClaimQueue(tag, "ALL", null, false, false, "sla"), Set.of(), 0, 3);
        var second = service.queue(new ClaimQueue(tag, "ALL", null, false, false, "sla"), Set.of(), 1, 3);
        assertEquals(4, first.getTotalElements());
        assertEquals(3, first.getContent().size());
        assertEquals(1, second.getContent().size());
    }

    @Test
    void searchTreatsWildcardsAsText() {
        assertEquals(0, service.queue(new ClaimQueue("%", "ALL", null, false, false, "sla"), Set.of(), 0, 25).getContent().stream()
            .filter(c -> c.getPolicyNumber().startsWith(tag)).count());
    }

    @Test
    void unknownStatusIsABadRequest() {
        var e = assertThrows(ResponseStatusException.class, () -> new ClaimQueue(null, "NOPE", null, false, false, "sla"));
        assertEquals(400, e.getStatusCode().value());
    }

    @Test
    void listKeepsEveryStatusAndNarrowsByMarketAndClaimant() {
        java.util.function.Function<org.springframework.data.domain.Page<Claim>, Long> ours =
            page -> page.getContent().stream().filter(c -> c.getPolicyNumber().startsWith(tag)).count();
        assertEquals(4, ours.apply(service.list("my", "claimant-01", null, Set.of(), "newest", 0, 100)), "settled included, market case-insensitive");
        assertEquals(0, ours.apply(service.list("SG", "claimant-01", null, Set.of(), "newest", 0, 100)));
        assertEquals(0, ours.apply(service.list(null, "someone-else", null, Set.of(), "newest", 0, 100)));
        assertEquals(1, ours.apply(service.list(null, "claimant-01", ClaimStatus.SETTLED, Set.of(), "newest", 0, 100)));
    }
}
