package com.example.claim.security;

import com.example.claim.common.RateLimiter;
import com.example.claim.notify.Mailer;
import com.example.claim.users.AppUser;
import com.example.claim.users.AppUserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;

/**
 * Sign-in hands out two HttpOnly cookies (see AuthCookies) and never a token the page could read. The access
 * token is short; the refresh token renews it and rotates on every use.
 */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    public static final int MIN_PASSWORD = 6;
    static final int FAILED_LOGINS = 10;

    private final AppUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthCookies cookies;
    private final RefreshTokens refreshTokens;
    private final PasswordResets resets;
    private final RateLimiter limiter;
    private final Mailer mailer;
    private final String webUrl;

    public AuthController(AppUserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService,
                          AuthCookies cookies, RefreshTokens refreshTokens, PasswordResets resets, RateLimiter limiter,
                          Mailer mailer, @Value("${app.web-url:http://localhost:4200}") String webUrl) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.cookies = cookies;
        this.refreshTokens = refreshTokens;
        this.resets = resets;
        this.limiter = limiter;
        this.mailer = mailer;
        this.webUrl = webUrl;
    }

    public record LoginRequest(String username, String password) {}
    public record SessionInfo(String username, String role, String fullName) {}
    public record ForgotRequest(String username) {}
    public record ResetRequest(String token, String password) {}
    public record Message(String message) {}

    @PostMapping("/login")
    public SessionInfo login(@RequestBody LoginRequest request, HttpServletRequest req, HttpServletResponse res) {
        // Slows password guessing: 10 wrong tries a minute per address and per account. Successes are not counted.
        String name = request.username() == null ? "" : request.username().trim();
        String ipBucket = "login-ip:" + req.getRemoteAddr(), userBucket = "login-user:" + name;
        if (limiter.isSpent(ipBucket, FAILED_LOGINS) || limiter.isSpent(userBucket, FAILED_LOGINS)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many sign-in attempts. Try again in a minute");
        }
        AppUser user = userRepository.findByUsername(name)
            .filter(AppUser::isEnabled)
            .filter(u -> request.password() != null && passwordEncoder.matches(request.password(), u.getPasswordHash()))
            .orElse(null);
        if (user == null) {
            limiter.tryAcquire(ipBucket, FAILED_LOGINS);
            limiter.tryAcquire(userBucket, FAILED_LOGINS);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }
        startSession(user, res);
        return new SessionInfo(user.getUsername(), user.getRole(), user.getFullName());
    }

    /** Swaps a live refresh cookie for a new pair. A used, unknown or expired one ends the session. */
    @PostMapping("/refresh")
    public SessionInfo refresh(HttpServletRequest req, HttpServletResponse res) {
        AppUser user = AuthCookies.read(req, AuthCookies.REFRESH)
            .flatMap(refreshTokens::rotate)
            .flatMap(userRepository::findByUsername)
            .filter(AppUser::isEnabled)
            .orElse(null);
        if (user == null) {
            cookies.clear(res);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session expired");
        }
        startSession(user, res);
        return new SessionInfo(user.getUsername(), user.getRole(), user.getFullName());
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpServletRequest req, HttpServletResponse res) {
        AuthCookies.read(req, AuthCookies.REFRESH).ifPresent(refreshTokens::revoke);
        cookies.clear(res);
    }

    /**
     * Always the same answer, whether or not the account exists or has an e-mail, so the form cannot be used to
     * find usernames. The link goes only to the address on file.
     */
    @PostMapping("/forgot")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public Message forgot(@RequestBody ForgotRequest request, HttpServletRequest req) {
        if (!limiter.tryAcquire("forgot:" + req.getRemoteAddr(), 5)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many requests. Try again in a minute");
        }
        String name = request.username() == null ? "" : request.username().trim();
        userRepository.findByUsername(name)
            .filter(AppUser::isEnabled)
            .filter(u -> u.getEmail() != null && !u.getEmail().isBlank())
            .ifPresent(u -> mailer.send(u.getEmail(), "Reset your GaMaWorks password",
                "Hello " + u.getFullName() + ",\n\nSomeone asked to reset the password for " + u.getUsername() + ".\n"
                + "To choose a new one, open this link within 30 minutes:\n\n"
                + webUrl + "/reset-password?token=" + resets.issue(u.getUsername()) + "\n\n"
                + "If it was not you, ignore this e-mail: your password stays as it is.\n\nGaMaWorks Insurance claims\n"));
        return new Message("If that account has an e-mail address, a reset link is on its way");
    }

    @PostMapping("/reset")
    @Transactional
    public Message reset(@RequestBody ResetRequest request, HttpServletRequest req) {
        if (!limiter.tryAcquire("reset:" + req.getRemoteAddr(), 10)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many requests. Try again in a minute");
        }
        if (request.password() == null || request.password().length() < MIN_PASSWORD) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password must be at least " + MIN_PASSWORD + " characters");
        }
        AppUser user = (request.token() == null ? java.util.Optional.<String>empty() : resets.consume(request.token()))
            .flatMap(userRepository::findByUsername)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "This reset link has expired or was already used"));
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        userRepository.save(user);
        // Whoever knew the old password is signed out everywhere.
        refreshTokens.revokeAll(user.getUsername());
        return new Message("Password changed. Sign in with the new one");
    }

    private void startSession(AppUser user, HttpServletResponse res) {
        cookies.set(res, jwtService.generateToken(user.getUsername(), user.getRole()), Duration.ofMillis(jwtService.expirationMs()),
            refreshTokens.issue(user.getUsername()), refreshTokens.ttl());
    }
}
