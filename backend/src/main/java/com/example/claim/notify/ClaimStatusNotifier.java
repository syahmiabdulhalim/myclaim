package com.example.claim.notify;

import com.example.claim.events.ClaimEvent;
import com.example.claim.claims.ClaimRepository;
import com.example.claim.users.AppUserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.Locale;

/** Tells the claimant, by e-mail, each time their claim moves. Fed from the claim-events topic, so only committed moves. */
@Component
public class ClaimStatusNotifier {

    private final ClaimRepository claims;
    private final AppUserRepository users;
    private final Mailer mailer;
    private final String webUrl;

    public ClaimStatusNotifier(ClaimRepository claims, AppUserRepository users, Mailer mailer,
                               @Value("${app.web-url:http://localhost:4200}") String webUrl) {
        this.claims = claims;
        this.users = users;
        this.mailer = mailer;
        this.webUrl = webUrl;
    }

    public void on(ClaimEvent e) {
        if (!e.statusChanged()) return; // reserve and payment entries are events too, but not news for the claimant
        claims.findById(e.claimId()).ifPresent(claim ->
            users.findByUsername(claim.getClaimantId())
                .filter(u -> u.getEmail() != null && !u.getEmail().isBlank())
                .ifPresent(u -> mailer.send(u.getEmail(), subject(claim.getClaimNumber(), e.toStatus()),
                    body(u.getFullName(), claim.getClaimNumber(), claim.getId().toString(), e.toStatus()))));
    }

    static String label(String status) {
        String s = status.replace('_', ' ').toLowerCase(Locale.ROOT);
        return Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    static String subject(String claimNumber, String status) {
        return "PENDING_INFO".equals(status)
            ? "We need more information for claim " + claimNumber
            : "Claim " + claimNumber + " is now " + label(status).toLowerCase(Locale.ROOT);
    }

    String body(String name, String claimNumber, String claimId, String status) {
        String next = switch (status) {
            case "PENDING_INFO" -> "Your claims officer has a question. Sign in to read it and reply; the review continues once you do.";
            case "APPROVED" -> "Your claim is approved. Payment follows, and you will hear from us again when it is made.";
            case "SETTLED" -> "Your claim is settled. The amount paid is on your claim file.";
            case "REJECTED" -> "Your claim was not approved. The reasons are on your claim file.";
            default -> "No action is needed from you.";
        };
        return "Hello " + name + ",\n\n"
            + "Claim " + claimNumber + " is now: " + label(status) + ".\n\n"
            + next + "\n\n"
            + "Open your claim: " + webUrl + "/claims/" + claimId + "\n\n"
            + "GaMaWorks Insurance claims\n";
    }
}
