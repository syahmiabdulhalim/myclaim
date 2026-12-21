package com.example.claim.events;

import com.example.claim.audit.AuditService;
import com.example.claim.claims.Claim;
import com.example.claim.claims.ClaimRepository;
import com.example.claim.claims.ClaimStatus;
import com.example.claim.notify.ClaimStatusNotifier;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.test.context.EmbeddedKafka;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

/** The real path: outbox -> relay -> Kafka topic -> e-mail consumer and dashboard consumer. */
@SpringBootTest(properties = "spring.kafka.bootstrap-servers=${spring.embedded.kafka.brokers}")
@EmbeddedKafka(partitions = 1, topics = ClaimEvent.TOPIC)
class KafkaClaimEventsTest {

    @Autowired AuditService audit;
    @Autowired ClaimRepository claims;
    @Autowired JdbcClient jdbc;
    @MockitoBean ClaimStatusNotifier notifier;
    @MockitoBean DashboardStream dashboard;

    private UUID claimId;

    @AfterEach
    void cleanUp() {
        jdbc.sql("DELETE FROM claim_event_outbox WHERE claim_id = ?").param(claimId).update();
        jdbc.sql("DELETE FROM claim_audit_logs WHERE claim_id = ?").param(claimId).update();
        claims.deleteById(claimId);
    }

    @Test
    void aClaimMoveReachesBothConsumersThroughKafka() {
        Claim c = new Claim();
        c.setClaimNumber("CLM-KAFKA-" + UUID.randomUUID().toString().substring(0, 6));
        c.setPolicyNumber("KAFKA-POL");
        c.setMarketCode("MY");
        c.setLobCode("MOTOR");
        c.setClaimantId("claimant-01");
        c.setDescription("kafka test");
        c.setStatus(ClaimStatus.IN_REVIEW);
        claimId = claims.saveAndFlush(c).getId();

        audit.log(claimId, "STATUS_UPDATED", "staff-01", "IN_REVIEW", "APPROVED", "test");

        // The relay runs every second; the consumers join the topic on start-up.
        ArgumentCaptor<ClaimEvent> mail = ArgumentCaptor.forClass(ClaimEvent.class);
        verify(notifier, timeout(30_000).atLeastOnce()).on(mail.capture());
        verify(dashboard, timeout(30_000).atLeastOnce()).on(any());
        ClaimEvent e = mail.getAllValues().stream().filter(x -> x.claimId().equals(claimId)).findFirst().orElseThrow();
        assertEquals("APPROVED", e.toStatus());
        assertEquals("STATUS_UPDATED", e.action());
    }
}
