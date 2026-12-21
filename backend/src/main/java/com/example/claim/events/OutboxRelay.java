package com.example.claim.events;

import com.example.claim.notify.ClaimStatusNotifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

/**
 * Moves claim events from the outbox table to Kafka, oldest first. With no broker configured
 * (spring.kafka.bootstrap-servers unset: tests, local runs) it hands them to the consumers in-process instead.
 */
@Component
public class OutboxRelay {

    private static final Logger log = LoggerFactory.getLogger(OutboxRelay.class);

    private final JdbcClient jdbc;
    private final ObjectProvider<KafkaTemplate<String, String>> kafka;
    private final JsonMapper json;
    private final ClaimStatusNotifier notifier;
    private final DashboardStream dashboard;
    private final boolean useKafka;

    public OutboxRelay(JdbcClient jdbc, ObjectProvider<KafkaTemplate<String, String>> kafka, JsonMapper json,
                       ClaimStatusNotifier notifier, DashboardStream dashboard,
                       @Value("${spring.kafka.bootstrap-servers:}") String bootstrapServers) {
        this.jdbc = jdbc;
        this.kafka = kafka;
        this.json = json;
        this.notifier = notifier;
        this.dashboard = dashboard;
        this.useKafka = !bootstrapServers.isBlank();
    }

    @Scheduled(fixedDelay = 1000)
    @Transactional
    public void relay() {
        // SKIP LOCKED: with several backend instances, each row is taken by one of them.
        List<ClaimEvent> batch = jdbc.sql("""
                SELECT id, claim_id, action, from_status, to_status, created_at FROM claim_event_outbox
                WHERE sent_at IS NULL ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED""")
            .query((rs, n) -> new ClaimEvent(rs.getLong(1), rs.getObject(2, UUID.class), rs.getString(3),
                rs.getString(4), rs.getString(5), rs.getTimestamp(6).toInstant()))
            .list();
        List<Long> sent = new ArrayList<>();
        for (ClaimEvent e : batch) {
            try {
                deliver(e);
                sent.add(e.id());
            } catch (Exception ex) {
                // Stop at the first failure so later events never overtake it; the next run retries from here.
                log.warn("Claim event {} not sent yet, will retry: {}", e.id(), ex.toString());
                break;
            }
        }
        if (!sent.isEmpty()) {
            jdbc.sql("UPDATE claim_event_outbox SET sent_at = NOW() WHERE id IN (:ids)").param("ids", sent).update();
        }
    }

    private void deliver(ClaimEvent e) throws Exception {
        if (useKafka) {
            kafka.getObject().send(ClaimEvent.TOPIC, e.claimId().toString(), json.writeValueAsString(e))
                .get(10, TimeUnit.SECONDS);
        } else {
            notifier.on(e);
            dashboard.on(e);
        }
    }

    /** Sent rows are only history once Kafka has them; keep a week for troubleshooting. */
    @Scheduled(fixedDelay = 1, timeUnit = TimeUnit.HOURS)
    public void purgeSent() {
        jdbc.sql("DELETE FROM claim_event_outbox WHERE sent_at < NOW() - INTERVAL '7 days'").update();
        // Far longer than any redelivery; the outbox id sequence never reuses ids, so old rows only cost space.
        jdbc.sql("DELETE FROM claim_email_sent WHERE sent_at < NOW() - INTERVAL '30 days'").update();
    }
}
