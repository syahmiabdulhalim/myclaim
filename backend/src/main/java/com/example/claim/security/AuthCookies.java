package com.example.claim.security;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Arrays;
import java.util.Optional;

/**
 * The session lives in two HttpOnly cookies that page scripts cannot read: a short access token sent with every
 * API call, and a refresh token sent only to /api/v1/auth. SameSite=Strict keeps other sites from sending them.
 */
@Component
public class AuthCookies {

    static final String ACCESS = "access_token";
    static final String REFRESH = "refresh_token";

    private final boolean secure;

    public AuthCookies(@Value("${app.cookies.secure:false}") boolean secure) {
        this.secure = secure;
    }

    void set(HttpServletResponse res, String access, Duration accessTtl, String refresh, Duration refreshTtl) {
        res.addHeader(HttpHeaders.SET_COOKIE, cookie(ACCESS, access, "/api", accessTtl));
        res.addHeader(HttpHeaders.SET_COOKIE, cookie(REFRESH, refresh, "/api/v1/auth", refreshTtl));
    }

    void clear(HttpServletResponse res) {
        res.addHeader(HttpHeaders.SET_COOKIE, cookie(ACCESS, "", "/api", Duration.ZERO));
        res.addHeader(HttpHeaders.SET_COOKIE, cookie(REFRESH, "", "/api/v1/auth", Duration.ZERO));
    }

    static Optional<String> read(HttpServletRequest req, String name) {
        Cookie[] cookies = req.getCookies();
        if (cookies == null) return Optional.empty();
        return Arrays.stream(cookies).filter(c -> name.equals(c.getName())).map(Cookie::getValue)
            .filter(v -> !v.isBlank()).findFirst();
    }

    private String cookie(String name, String value, String path, Duration maxAge) {
        return ResponseCookie.from(name, value).httpOnly(true).secure(secure).sameSite("Strict")
            .path(path).maxAge(maxAge).build().toString();
    }
}
