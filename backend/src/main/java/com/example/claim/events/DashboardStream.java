package com.example.claim.events;

import com.example.claim.claims.ClaimRepository;
import com.example.claim.users.MarketScope;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/** Open manager dashboards on this instance; each is told when a claim in its markets changes, and reloads. */
@Component
@RequiredArgsConstructor
public class DashboardStream {

    // The page reconnects when this runs out, which re-checks the session.
    static final long TIMEOUT_MS = 10 * 60 * 1000;

    private record Subscriber(SseEmitter emitter, Set<String> markets) {}

    private final Set<Subscriber> subscribers = ConcurrentHashMap.newKeySet();
    private final ClaimRepository claims;

    public SseEmitter subscribe(Set<String> markets) {
        return subscribe(new SseEmitter(TIMEOUT_MS), markets);
    }

    SseEmitter subscribe(SseEmitter emitter, Set<String> markets) {
        Subscriber s = new Subscriber(emitter, markets);
        subscribers.add(s);
        s.emitter().onCompletion(() -> subscribers.remove(s));
        s.emitter().onTimeout(() -> subscribers.remove(s));
        s.emitter().onError(e -> subscribers.remove(s));
        return s.emitter();
    }

    public void on(ClaimEvent e) {
        if (subscribers.isEmpty()) return;
        String market = claims.findById(e.claimId()).map(c -> c.getMarketCode()).orElse(null);
        if (market == null) return;
        for (Subscriber s : subscribers) {
            if (!MarketScope.allows(s.markets(), market)) continue;
            try {
                s.emitter().send(SseEmitter.event().name("claim").data(Map.of("claimId", e.claimId(), "action", e.action())));
            } catch (Exception gone) {
                subscribers.remove(s); // the browser went away
            }
        }
    }

    int size() {
        return subscribers.size();
    }
}
