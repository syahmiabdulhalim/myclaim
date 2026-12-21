package com.example.claim.security;

import com.example.claim.users.AppUser;
import com.example.claim.users.AppUserRepository;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Sign-in by cookie, refresh rotation and reuse, sign-out, and the reset link, against PostgreSQL. */
@SpringBootTest
@AutoConfigureMockMvc
class AuthFlowTest {

    @Autowired private MockMvc mvc;
    @Autowired private AppUserRepository users;
    @Autowired private PasswordEncoder encoder;
    @Autowired private PasswordResets resets;
    @Autowired private JdbcTemplate jdbc;

    private final String name = "authtest-" + UUID.randomUUID().toString().substring(0, 8);
    // Each test signs in from its own address, so the per-address limit of one test never touches another.
    private final String ip = "10.9." + (int) (Math.random() * 250) + "." + (int) (Math.random() * 250);

    @BeforeEach
    void user() {
        AppUser u = new AppUser();
        u.setUsername(name);
        u.setPasswordHash(encoder.encode("first-pass"));
        u.setRole("CLAIMANT");
        u.setFullName("Auth Test");
        u.setEmail(name + "@example.test");
        u.setEnabled(true);
        users.save(u);
    }

    @AfterEach
    void cleanUp() {
        jdbc.update("DELETE FROM refresh_tokens WHERE username = ?", name);
        jdbc.update("DELETE FROM password_reset_tokens WHERE username = ?", name);
        jdbc.update("DELETE FROM rate_limit_hits WHERE bucket LIKE ? OR bucket LIKE ?", "%" + name, "%:" + ip);
        jdbc.update("DELETE FROM rate_limit_hits WHERE bucket IN ('forgot:127.0.0.1', 'reset:127.0.0.1')");
        users.findByUsername(name).ifPresent(users::delete);
    }

    private MvcResult login(String password) throws Exception {
        return mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content("{\"username\":\"" + name + "\",\"password\":\"" + password + "\"}")
            .with(r -> { r.setRemoteAddr(ip); return r; })).andReturn();
    }

    @Test
    void signInSetsHttpOnlyCookiesAndNoTokenInTheBody() throws Exception {
        MvcResult r = login("first-pass");
        assertEquals(200, r.getResponse().getStatus());
        assertFalse(r.getResponse().getContentAsString().contains("token"));
        Cookie access = r.getResponse().getCookie(AuthCookies.ACCESS);
        assertNotNull(access);
        assertTrue(access.isHttpOnly());
        assertTrue(r.getResponse().getHeaders("Set-Cookie").stream().allMatch(h -> h.contains("SameSite=Strict")));

        mvc.perform(get("/api/v1/claims").cookie(access)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/claims")).andExpect(status().isUnauthorized());
    }

    @Test
    void refreshRotatesAndAReusedTokenEndsEverySession() throws Exception {
        Cookie first = login("first-pass").getResponse().getCookie(AuthCookies.REFRESH);
        MvcResult renewed = mvc.perform(post("/api/v1/auth/refresh").cookie(first)).andExpect(status().isOk()).andReturn();
        Cookie second = renewed.getResponse().getCookie(AuthCookies.REFRESH);
        assertNotEquals(first.getValue(), second.getValue());

        // Straight away, the first token again is a second tab that lost the race: refused, nothing else ends.
        mvc.perform(post("/api/v1/auth/refresh").cookie(first)).andExpect(status().isUnauthorized());
        Cookie third = mvc.perform(post("/api/v1/auth/refresh").cookie(second)).andExpect(status().isOk())
            .andReturn().getResponse().getCookie(AuthCookies.REFRESH);

        // A minute later it means someone kept a copy: it and the live one both stop working.
        jdbc.update("UPDATE refresh_tokens SET revoked_at = now() - interval '1 minute' WHERE username = ? AND revoked_at IS NOT NULL", name);
        mvc.perform(post("/api/v1/auth/refresh").cookie(first)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/auth/refresh").cookie(third)).andExpect(status().isUnauthorized());
    }

    @Test
    void signOutRevokesTheRefreshToken() throws Exception {
        Cookie refresh = login("first-pass").getResponse().getCookie(AuthCookies.REFRESH);
        mvc.perform(post("/api/v1/auth/logout").cookie(refresh)).andExpect(status().isNoContent());
        mvc.perform(post("/api/v1/auth/refresh").cookie(refresh)).andExpect(status().isUnauthorized());
    }

    @Test
    void resetLinkWorksOnceAndEndsOldSessions() throws Exception {
        Cookie refresh = login("first-pass").getResponse().getCookie(AuthCookies.REFRESH);
        String token = resets.issue(name);
        String body = "{\"token\":\"" + token + "\",\"password\":\"second-pass\"}";

        mvc.perform(post("/api/v1/auth/reset").contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isOk());
        mvc.perform(post("/api/v1/auth/reset").contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isBadRequest());

        mvc.perform(post("/api/v1/auth/refresh").cookie(refresh)).andExpect(status().isUnauthorized());
        assertEquals(401, login("first-pass").getResponse().getStatus());
        assertEquals(200, login("second-pass").getResponse().getStatus());
    }

    @Test
    void forgotAnswersTheSameForUnknownAccounts() throws Exception {
        String known = mvc.perform(post("/api/v1/auth/forgot").contentType(MediaType.APPLICATION_JSON).content("{\"username\":\"" + name + "\"}"))
            .andExpect(status().isAccepted()).andReturn().getResponse().getContentAsString();
        String unknown = mvc.perform(post("/api/v1/auth/forgot").contentType(MediaType.APPLICATION_JSON).content("{\"username\":\"nobody-" + name + "\"}"))
            .andExpect(status().isAccepted()).andReturn().getResponse().getContentAsString();
        assertEquals(known, unknown);
        assertEquals(1, jdbc.queryForObject("SELECT count(*) FROM password_reset_tokens WHERE username = ?", Integer.class, name));
    }

    @Test
    void onlyWrongPasswordsCountTowardTheLimit() throws Exception {
        for (int i = 0; i < 12; i++) assertEquals(200, login("first-pass").getResponse().getStatus());
        // Counts live in one-minute windows: if a new minute starts mid-run, the count restarts, so run again.
        java.time.Instant minute;
        do {
            minute = java.time.Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MINUTES);
            for (int i = 0; i < 10; i++) login("wrong");
        } while (!minute.equals(java.time.Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MINUTES)));
        assertEquals(429, login("first-pass").getResponse().getStatus());
    }
}
