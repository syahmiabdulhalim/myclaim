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

    public record UserSummary(
        UUID id,
        String username,
        String role,
        String fullName,
        boolean enabled,
        Instant createdAt
    ) {}

    public record CreateUserRequest(
        String username,
        String password,
        String role,
        String fullName
    ) {}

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
        return toSummary(userRepository.save(user));
    }

    

    @PostMapping
    @PreAuthorize("hasRole('MANAGER')")
    @ResponseStatus(HttpStatus.CREATED)
    public UserSummary createUser(@RequestBody CreateUserRequest request) {
        if (request.username() == null || request.username().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Username is required");
        }
        if (request.password() == null || request.password().length() < 6) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password must be at least 6 characters");
        }
        String normalizedRole = request.role() != null ? request.role().trim().toUpperCase() : "";
        if (!VALID_ROLES.contains(normalizedRole)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid role. Allowed: CLAIMANT, STAFF, MANAGER");
        }
        if (request.fullName() == null || request.fullName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Full name is required");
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
        user.setEnabled(true);

        return toSummary(userRepository.save(user));
    }

    private UserSummary toSummary(AppUser u) {
        return new UserSummary(
            u.getId(),
            u.getUsername(),
            u.getRole(),
            u.getFullName(),
            u.isEnabled(),
            u.getCreatedAt()
        );
    }
}