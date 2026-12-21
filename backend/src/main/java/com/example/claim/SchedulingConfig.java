package com.example.claim;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Runs the outbox relay and the rate-limit sweep. Tests turn it off (src/test/resources/config/application.properties):
 * cached test contexts share one database, and a relay left running in one steals another test's events.
 */
@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "app.scheduling.enabled", havingValue = "true", matchIfMissing = true)
class SchedulingConfig {
}
