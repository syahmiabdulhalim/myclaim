package com.example.claim.events;

import com.example.claim.notify.ClaimStatusNotifier;
import lombok.RequiredArgsConstructor;
import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.config.TopicBuilder;
import tools.jackson.databind.json.JsonMapper;

/** The Kafka consumers of claim events. Present only when a broker is configured. */
@Configuration
@ConditionalOnProperty("spring.kafka.bootstrap-servers")
@RequiredArgsConstructor
public class KafkaClaimEventListener {

    private final ClaimStatusNotifier notifier;
    private final DashboardStream dashboard;
    private final JsonMapper json;

    /** Keyed by claim id, so one claim's events stay in order on one partition. */
    @Bean
    NewTopic claimEventsTopic() {
        return TopicBuilder.name(ClaimEvent.TOPIC).partitions(3).replicas(1).build();
    }

    /**
     * One group for the whole cluster: each event reaches one instance; ClaimStatusNotifier skips redeliveries.
     * A new group starts at the earliest offset, so events sent before it joined still get their e-mail.
     */
    @KafkaListener(topics = ClaimEvent.TOPIC, groupId = "claim-email", properties = "auto.offset.reset=earliest")
    void email(String event) {
        notifier.on(json.readValue(event, ClaimEvent.class));
    }

    /** Each instance holds its own browser connections, so each needs every event: a group of its own, from now on. */
    @KafkaListener(topics = ClaimEvent.TOPIC, groupId = "dashboard-${random.uuid}", properties = "auto.offset.reset=latest")
    void dashboard(String event) {
        dashboard.on(json.readValue(event, ClaimEvent.class));
    }
}
