package com.example.claim.claims;

import com.example.claim.audit.AuditService;
import com.example.claim.claims.dto.UpdateClaimRequest;
import com.example.claim.ledger.LedgerService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ClaimMoneyTransitionTest {

    @Mock private ClaimRepository claimRepository;
    @Mock private LedgerService ledgerService;
    @Mock private AuditService auditService;
    @Mock
    private com.example.claim.users.MarketScope marketScope;

    @InjectMocks private ClaimService claimService;

    private final UsernamePasswordAuthenticationToken staff =
        new UsernamePasswordAuthenticationToken("staff-01", null, List.of());

    private Claim claimIn(ClaimStatus status, String reserve, String paid) {
        Claim claim = new Claim();
        claim.setId(UUID.randomUUID());
        claim.setStatus(status);
        claim.setEstimatedReserve(new BigDecimal(reserve));
        claim.setSettledAmount(new BigDecimal(paid));
        when(claimRepository.findById(claim.getId())).thenReturn(Optional.of(claim));
        return claim;
    }

    @Test
    void cannotApproveWithoutReserve() {
        Claim claim = claimIn(ClaimStatus.IN_REVIEW, "0", "0");
        var ex = assertThrows(ResponseStatusException.class,
            () -> claimService.updateClaim(claim.getId(), new UpdateClaimRequest("APPROVED"), staff));
        assertTrue(ex.getReason().contains("Set a reserve"));
    }

    @Test
    void cannotSettleWithoutPayment() {
        Claim claim = claimIn(ClaimStatus.APPROVED, "1000", "0");
        var ex = assertThrows(ResponseStatusException.class,
            () -> claimService.updateClaim(claim.getId(), new UpdateClaimRequest("SETTLED"), staff));
        assertTrue(ex.getReason().contains("Record a payment"));
    }

    @Test
    void settlingAndRejectingReleaseOutstandingReserve() {
        when(claimRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        Claim settled = claimIn(ClaimStatus.APPROVED, "1000", "800");
        claimService.updateClaim(settled.getId(), new UpdateClaimRequest("SETTLED"), staff);
        verify(ledgerService).releaseOutstanding(eq(settled), eq("staff-01"), contains("was settled"));

        Claim rejected = claimIn(ClaimStatus.IN_REVIEW, "500", "0");
        claimService.updateClaim(rejected.getId(), new UpdateClaimRequest("REJECTED"), staff);
        verify(ledgerService).releaseOutstanding(eq(rejected), eq("staff-01"), contains("was rejected"));
    }
}
