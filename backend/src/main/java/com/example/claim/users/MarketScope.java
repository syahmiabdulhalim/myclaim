package com.example.claim.users;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.Set;

/**
 * Which markets the caller may see. Read from the database on each call, so a change a manager makes
 * applies at once rather than when the access token is renewed.
 */
@Component
@RequiredArgsConstructor
public class MarketScope {

    private final AppUserRepository userRepository;

    /** Empty means every market. Claimants get every market here: they are limited to their own claims instead. */
    public Set<String> of(Authentication auth) {
        if (auth.getAuthorities().stream().anyMatch(a -> "ROLE_CLAIMANT".equals(a.getAuthority()))) {
            return Set.of();
        }
        // Fail closed: a token for an account that no longer exists sees nothing.
        AppUser user = userRepository.findByUsername(auth.getName())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Unknown user"));
        return Set.copyOf(user.getMarketCodes());
    }

    /** Markets of the officer a claim is being assigned to; 400 unless it is an enabled staff member or manager. */
    public Set<String> ofOfficer(String username) {
        AppUser officer = userRepository.findByUsername(username)
            .filter(u -> u.isEnabled() && !"CLAIMANT".equals(u.getRole()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown officer: " + username));
        return Set.copyOf(officer.getMarketCodes());
    }

    public static boolean allows(Set<String> markets, String marketCode) {
        return markets.isEmpty() || markets.contains(marketCode);
    }
}
