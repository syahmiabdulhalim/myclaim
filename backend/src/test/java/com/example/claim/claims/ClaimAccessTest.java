package com.example.claim.claims;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ClaimAccessTest {

    @Mock
    private ClaimRepository claimRepository;

    @Mock
    private com.example.claim.users.MarketScope marketScope;

    @Mock
    private com.example.claim.audit.AuditService auditService;

    @InjectMocks
    private ClaimService claimService;

    private static Authentication user(String name, String role) {
        return new UsernamePasswordAuthenticationToken(name, null, List.of(new SimpleGrantedAuthority("ROLE_" + role)));
    }

    private Claim claimOwnedBy(String claimantId) {
        Claim claim = new Claim();
        claim.setClaimantId(claimantId);
        UUID id = UUID.randomUUID();
        claim.setId(id);
        when(claimRepository.findById(id)).thenReturn(Optional.of(claim));
        return claim;
    }

    @Test
    void claimantCanReadOwnClaim() {
        Claim claim = claimOwnedBy("claimant-01");
        assertSame(claim, claimService.getClaimForUser(claim.getId(), user("claimant-01", "CLAIMANT")));
    }

    @Test
    void claimantGets404ForSomeoneElsesClaim() {
        Claim claim = claimOwnedBy("claimant-01");
        var ex = assertThrows(ResponseStatusException.class,
            () -> claimService.getClaimForUser(claim.getId(), user("claimant-02", "CLAIMANT")));
        assertEquals(404, ex.getStatusCode().value());
    }

    @Test
    void staffCanReadAnyClaim() {
        Claim claim = claimOwnedBy("claimant-01");
        assertSame(claim, claimService.getClaimForUser(claim.getId(), user("staff-01", "STAFF")));
    }

    @Test
    void statusChangeSetsSlaAndTerminalStatusClearsIt() {
        Claim claim = new Claim();
        claim.setStatus(ClaimStatus.SUBMITTED);
        assertNotNull(claim.getSlaDueAt());
        claim.setStatus(ClaimStatus.SETTLED);
        assertNull(claim.getSlaDueAt());
    }

    @Test
    void staffGet404ForAClaimOutsideTheirMarkets() {
        Claim claim = claimOwnedBy("claimant-01");
        claim.setMarketCode("SG");
        Authentication staff = user("staff-my", "STAFF");
        when(marketScope.of(staff)).thenReturn(java.util.Set.of("MY"));

        var ex = assertThrows(ResponseStatusException.class, () -> claimService.getClaimForUser(claim.getId(), staff));
        assertEquals(404, ex.getStatusCode().value());
    }

    @Test
    void staffCanReadAClaimInTheirMarket() {
        Claim claim = claimOwnedBy("claimant-01");
        claim.setMarketCode("MY");
        Authentication staff = user("staff-my", "STAFF");
        when(marketScope.of(staff)).thenReturn(java.util.Set.of("MY", "TH"));

        assertSame(claim, claimService.getClaimForUser(claim.getId(), staff));
    }

    @Test
    void noMarketsMeansEveryMarket() {
        assertTrue(com.example.claim.users.MarketScope.allows(java.util.Set.of(), "ID"));
        assertFalse(com.example.claim.users.MarketScope.allows(java.util.Set.of("MY"), "ID"));
    }

    @Test
    void cannotAssignToAnOfficerOutsideTheClaimsMarket() {
        Claim claim = claimOwnedBy("claimant-01");
        claim.setMarketCode("SG");
        claim.setStatus(ClaimStatus.SUBMITTED);
        when(marketScope.ofOfficer("staff-my")).thenReturn(java.util.Set.of("MY"));

        var ex = assertThrows(ResponseStatusException.class,
            () -> claimService.assignClaim(claim.getId(), "staff-my", user("manager-01", "MANAGER")));
        assertEquals(400, ex.getStatusCode().value());
        assertNull(claim.getAssignedOfficerId());
    }

    @Test
    void canAssignToAnOfficerInTheClaimsMarket() {
        Claim claim = claimOwnedBy("claimant-01");
        claim.setMarketCode("MY");
        claim.setStatus(ClaimStatus.SUBMITTED);
        when(marketScope.ofOfficer("staff-my")).thenReturn(java.util.Set.of("MY"));
        when(claimRepository.save(claim)).thenReturn(claim);

        claimService.assignClaim(claim.getId(), "staff-my", user("manager-01", "MANAGER"));
        assertEquals("staff-my", claim.getAssignedOfficerId());
        assertEquals(ClaimStatus.ASSIGNED, claim.getStatus());
    }
}
