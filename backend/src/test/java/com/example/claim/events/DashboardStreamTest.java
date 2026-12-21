package com.example.claim.events;

import com.example.claim.claims.Claim;
import com.example.claim.claims.ClaimRepository;
import org.junit.jupiter.api.Test;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.time.Instant;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class DashboardStreamTest {

    /** Counts what would go to the browser. */
    static class CountingEmitter extends SseEmitter {
        final AtomicInteger sent = new AtomicInteger();
        boolean broken;

        @Override
        public void send(SseEventBuilder builder) throws IOException {
            if (broken) throw new IOException("browser closed");
            sent.incrementAndGet();
        }
    }

    private final ClaimRepository claims = mock(ClaimRepository.class);
    private final DashboardStream stream = new DashboardStream(claims);

    private ClaimEvent eventInMarket(String market) {
        Claim claim = new Claim();
        claim.setMarketCode(market);
        UUID id = UUID.randomUUID();
        when(claims.findById(id)).thenReturn(Optional.of(claim));
        return new ClaimEvent(1, id, "STATUS_UPDATED", "IN_REVIEW", "APPROVED", Instant.now());
    }

    @Test
    void onlyDashboardsCoveringTheClaimsMarketAreTold() {
        CountingEmitter malaysia = new CountingEmitter(), singapore = new CountingEmitter(), regional = new CountingEmitter();
        stream.subscribe(malaysia, Set.of("MY"));
        stream.subscribe(singapore, Set.of("SG"));
        stream.subscribe(regional, Set.of());

        stream.on(eventInMarket("MY"));

        assertEquals(1, malaysia.sent.get());
        assertEquals(0, singapore.sent.get());
        assertEquals(1, regional.sent.get());
    }

    @Test
    void aClosedBrowserIsDropped() {
        CountingEmitter gone = new CountingEmitter();
        gone.broken = true;
        stream.subscribe(gone, Set.of());

        stream.on(eventInMarket("MY"));

        assertEquals(0, stream.size());
    }

    @Test
    void anEventSurvivesTheTripThroughJson() {
        JsonMapper json = JsonMapper.builder().build();
        ClaimEvent e = new ClaimEvent(7, UUID.randomUUID(), "CREATE", null, "SUBMITTED", Instant.parse("2026-12-21T10:00:00Z"));

        assertEquals(e, json.readValue(json.writeValueAsString(e), ClaimEvent.class));
        assertTrue(e.statusChanged());
        assertFalse(new ClaimEvent(8, e.claimId(), "PAYMENT_MADE", null, null, e.at()).statusChanged());
    }
}
