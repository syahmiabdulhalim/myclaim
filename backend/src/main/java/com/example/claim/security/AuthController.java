package com.example.claim.security;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;

    public record LoginRequest(@NotBlank String username, @NotBlank String password) {}
    public record LoginResponse(String token, String username, String role) {}

    private record DemoUser(String username, String rawPassword, String role) {}

    private static final Map<String, DemoUser> USERS = Map.of(
        "claimant-01", new DemoUser("claimant-01", "password123", "CLAIMANT"),
        "officer-my-01", new DemoUser("officer-my-01", "password123", "STAFF"),
        "manager-01", new DemoUser("manager-01", "password123", "MANAGER")
    );

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest req) {
        DemoUser user = USERS.get(req.username());
        if (user == null || !user.rawPassword().equals(req.password())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid username or password");
        }
        String token = jwtService.generateToken(user.username(), user.role());
        return new LoginResponse(token, user.username(), user.role());
    }
}