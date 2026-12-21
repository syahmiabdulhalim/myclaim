package com.example.claim.claims;

import com.example.claim.policies.Policy;
import com.example.claim.policies.PolicyRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class PolicyCoverageTest {

    @Mock private PolicyRepository policyRepository;
    @Mock private com.example.claim.reference.MarketRepository marketRepository;
    @InjectMocks private ClaimService claimService;

    private static final LocalDate IN_PERIOD = LocalDate.of(2025, 6, 1);

    @BeforeEach
    void setUp() {
        Policy policy = new Policy();
        policy.setPolicyNumber("POL-MY-1001");
        policy.setHolderId("claimant-01");
        policy.setMarketCode("MY");
        policy.setLobCode("MOTOR");
        policy.setEffectiveFrom(LocalDate.of(2025, 1, 1));
        policy.setEffectiveTo(LocalDate.of(2025, 12, 31));
        policy.setSumInsured(new BigDecimal("80000.00"));
        when(policyRepository.findById("POL-MY-1001")).thenReturn(Optional.of(policy));
        marketIn("Asia/Kuala_Lumpur");
    }

    private void marketIn(String zone) {
        var market = new com.example.claim.reference.Market();
        market.setTimeZone(zone);
        when(marketRepository.findById(org.mockito.ArgumentMatchers.anyString())).thenReturn(Optional.of(market));
    }

    private String rejection(String policyNo, String claimant, String market, String lob, LocalDate date) {
        return assertThrows(ResponseStatusException.class,
            () -> claimService.validateCoverage(policyNo, claimant, market, lob, date)).getReason();
    }

    @Test
    void validPolicyPasses() {
        assertDoesNotThrow(() -> claimService.validateCoverage("POL-MY-1001", "claimant-01", "MY", "MOTOR", IN_PERIOD));
    }

    @Test
    void policyBoundariesAreInclusive() {
        assertDoesNotThrow(() -> claimService.validateCoverage("POL-MY-1001", "claimant-01", "MY", "MOTOR", LocalDate.of(2025, 1, 1)));
        assertDoesNotThrow(() -> claimService.validateCoverage("POL-MY-1001", "claimant-01", "MY", "MOTOR", LocalDate.of(2025, 12, 31)));
    }

    @Test
    void unknownAndOtherPeoplesPoliciesGetTheSameMessage() {
        assertEquals("Policy POL-X not found for claimant claimant-01", rejection("POL-X", "claimant-01", "MY", "MOTOR", IN_PERIOD));
        assertTrue(rejection("POL-MY-1001", "claimant-02", "MY", "MOTOR", IN_PERIOD).contains("not found"));
    }

    @Test
    void wrongMarketOrLobIsRejected() {
        assertTrue(rejection("POL-MY-1001", "claimant-01", "SG", "MOTOR", IN_PERIOD).contains("covers MOTOR in MY"));
        assertTrue(rejection("POL-MY-1001", "claimant-01", "MY", "PROPERTY", IN_PERIOD).contains("covers MOTOR in MY"));
    }

    @Test
    void incidentOutsidePeriodIsRejected() {
        assertTrue(rejection("POL-MY-1001", "claimant-01", "MY", "MOTOR", LocalDate.of(2024, 12, 31)).contains("outside the policy period"));
    }

    @Test
    void futureIncidentIsRejected() {
        assertTrue(rejection("POL-MY-1001", "claimant-01", "MY", "MOTOR", LocalDate.now().plusDays(5)).contains("future"));
    }

    @Test
    void futureIsJudgedInTheMarketsTimeZone() {
        // UTC+14 and UTC-11 are 25h apart, so this date is always "today" in one and the future in the other.
        LocalDate kiritimatiToday = LocalDate.now(java.time.ZoneId.of("Pacific/Kiritimati"));

        marketIn("Pacific/Kiritimati");
        assertFalse(rejection("POL-MY-1001", "claimant-01", "MY", "MOTOR", kiritimatiToday).contains("future"));

        marketIn("Pacific/Pago_Pago");
        assertTrue(rejection("POL-MY-1001", "claimant-01", "MY", "MOTOR", kiritimatiToday).contains("future"));
    }
}
