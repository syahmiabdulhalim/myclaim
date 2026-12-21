package com.example.claim.events;

import com.example.claim.audit.AuditService;
import com.example.claim.claims.Claim;
import com.example.claim.claims.ClaimRepository;
import com.example.claim.claims.ClaimStatus;
import org.junit.jupiter.api.AfterEach;
import com.example.claim.notify.ClaimStatusNotifier;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

/** No broker in tests, so the relay hands events to the consumers in-process: the same path, minus Kafka. */
@SpringBootTest
class OutboxRelayTest {

    @Autowired AuditService audit;
    @Autowired OutboxRelay relay;
    @Autowired JdbcClient jdbc;
    @Autowired ClaimRepository claims;
    @MockitoBean ClaimStatusNotifier notifier;

    private UUID claimId;

    @AfterEach
    void cleanUp() {
        jdbc.sql("DELETE FROM claim_event_outbox WHERE claim_id = ?").param(claimId).update();
        jdbc.sql("DELETE FROM claim_audit_logs WHERE claim_id = ?").param(claimId).update();
        claims.deleteById(claimId);
    }

    @Test
    void anAuditedMoveIsQueuedThenDeliveredOnceAndMarkedSent() {
        Claim c = new Claim();
        c.setClaimNumber("CLM-OUTBOX-" + UUID.randomUUID().toString().substring(0, 6));
        c.setPolicyNumber("OUTBOX-POL");
        c.setMarketCode("MY");
        c.setLobCode("MOTOR");
        c.setClaimantId("claimant-01");
        c.setDescription("outbox test");
        c.setStatus(ClaimStatus.IN_REVIEW);
        claimId = claims.saveAndFlush(c).getId();
        audit.log(claimId, "STATUS_UPDATED", "staff-01", "IN_REVIEW", "APPROVED", "test");
        assertEquals(1, jdbc.sql("SELECT count(*) FROM claim_event_outbox WHERE claim_id = ?").param(claimId).query(Long.class).single());

        assertEquals(1, unsent(claimId), "no scheduled relay in tests (SchedulingConfig), so nothing took it yet");

        relay.relay();
        relay.relay(); // a second run must not send it again

        ArgumentCaptor<ClaimEvent> sent = ArgumentCaptor.forClass(ClaimEvent.class);
        verify(notifier, atLeastOnce()).on(sent.capture());
        assertEquals(1, sent.getAllValues().stream().filter(e -> e.claimId().equals(claimId)).count());
        ClaimEvent e = sent.getAllValues().stream().filter(x -> x.claimId().equals(claimId)).findFirst().orElseThrow();
        assertEquals("APPROVED", e.toStatus());
        assertEquals(0, unsent(claimId));
    }

    private long unsent(UUID claimId) {
        return jdbc.sql("SELECT count(*) FROM claim_event_outbox WHERE claim_id = ? AND sent_at IS NULL")
            .param(claimId).query(Long.class).single();
    }
}
