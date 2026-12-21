package com.example.claim.claims;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Fixed one-minute window per caller: the first {@code limit} calls in a window pass, the rest are refused
 * until the window rolls over.
 * shortcut: memory of one instance only, so each backend replica counts on its own and a restart forgets; move it to Redis or the gateway when running more than one instance.
 */
public class IpRateLimiter {

    private record Window(long start, int count) {}

    private static final long WINDOW_MS = 60_000;
    private static final int SWEEP_AT = 10_000;

    private final int limit;
    private final Map<String, Window> windows = new ConcurrentHashMap<>();

    public IpRateLimiter(int limit) {
        this.limit = limit;
    }

    public boolean tryAcquire(String key, long nowMs) {
        // Many distinct callers: drop the finished windows so the map cannot grow without bound.
        if (windows.size() > SWEEP_AT) windows.values().removeIf(w -> nowMs - w.start() >= WINDOW_MS);
        Window w = windows.compute(key, (k, old) -> old == null || nowMs - old.start() >= WINDOW_MS
            ? new Window(nowMs, 1) : new Window(old.start(), old.count() + 1));
        return w.count() <= limit;
    }
}
