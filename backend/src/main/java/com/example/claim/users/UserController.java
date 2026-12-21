package com.example.claim.users;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
public class UserController {

    private static final Set<String> VALID_ROLES = Set.of("CLAIMANT", "STAFF", "MANAGER");

    private final AppUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final com.example.claim.security.RefreshTokens refreshTokens;
    private final com.example.claim.reference.MarketRepository marketRepository;

    public record UserSummary(
        UUID id,
        String username,
        String role,
        String fullName,
        String email,
        boolean enabled,
        Instant createdAt,
        List<String> marketCodes
    ) {}

    public record CreateUserRequest(
        String username,
        String password,
        String role,
        String fullName,
        String email,
        List<String> marketCodes
    ) {}

    public record MarketsRequest(List<String> marketCodes) {}

    @GetMapping
    @PreAuthorize("hasRole('MANAGER')")
    public List<UserSummary> listUsers() {
        return userRepository.findAll().stream()
            .map(this::toSummary)
            .toList();
    }

   @PatchMapping("/{id}/toggle-enabled")
    @PreAuthorize("hasRole('MANAGER')")
    public UserSummary toggleEnabled(@PathVariable UUID id, Authentication auth) {
        AppUser user = userRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        if (auth != null && user.getUsername().equals(auth.getName()) && user.isEnabled()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot disable your own active account");
        }

        user.setEnabled(!user.isEnabled());
        // A disabled account loses its sessions now, not when its last access token runs out.
        if (!user.isEnabled()) refreshTokens.revokeAll(user.getUsername());
        return toSummary(userRepository.save(user));
    }

    

    @PostMapping
    @PreAuthorize("hasRole('MANAGER')")
    @ResponseStatus(HttpStatus.CREATED)
    public UserSummary createUser(@RequestBody CreateUserRequest request) {
        if (request.username() == null || request.username().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Username is required");
        }
        if (request.password() == null || request.password().length() < com.example.claim.security.AuthController.MIN_PASSWORD) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password must be at least " + com.example.claim.security.AuthController.MIN_PASSWORD + " characters");
        }
        String normalizedRole = request.role() != null ? request.role().trim().toUpperCase() : "";
        if (!VALID_ROLES.contains(normalizedRole)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid role. Allowed: CLAIMANT, STAFF, MANAGER");
        }
        if (request.fullName() == null || request.fullName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Full name is required");
        }

        String email = request.email() == null || request.email().isBlank() ? null : request.email().trim();
        // A light check: the address is proven only when mail to it arrives.
        if (email != null && !email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "E-mail address looks wrong");
        }

        String trimmedUsername = request.username().trim();
        if (userRepository.findByUsername(trimmedUsername).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username already exists");
        }

        AppUser user = new AppUser();
        user.setUsername(trimmedUsername);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(normalizedRole);
        user.setFullName(request.fullName().trim());
        user.setEmail(email);
        user.setEnabled(true);
        user.setMarketCodes(validMarkets(request.marketCodes()));

        return toSummary(userRepository.save(user));
    }

    /** Sets which markets a staff member or manager works in; an empty list means every market. */
    @PutMapping("/{id}/markets")
    @PreAuthorize("hasRole('MANAGER')")
    public UserSummary setMarkets(@PathVariable UUID id, @RequestBody MarketsRequest request, Authentication auth) {
        AppUser user = userRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        // Narrowing yourself could lock you out of markets nobody else covers.
        if (auth != null && user.getUsername().equals(auth.getName())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ask another manager to change your own markets");
        }
        user.setMarketCodes(validMarkets(request.marketCodes()));
        return toSummary(userRepository.save(user));
    }

    private List<String> validMarkets(List<String> codes) {
        if (codes == null) return new java.util.ArrayList<>();
        List<String> clean = codes.stream().map(c -> c == null ? "" : c.trim().toUpperCase()).distinct().sorted().toList();
        for (String code : clean) {
            if (!marketRepository.existsById(code)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown market: " + code);
            }
        }
        return new java.util.ArrayList<>(clean);
    }

    private UserSummary toSummary(AppUser u) {
        return new UserSummary(
            u.getId(),
            u.getUsername(),
            u.getRole(),
            u.getFullName(),
            u.getEmail(),
            u.isEnabled(),
            u.getCreatedAt(),
            u.getMarketCodes()
        );
    }
}