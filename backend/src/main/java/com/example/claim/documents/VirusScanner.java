package com.example.claim.documents;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;

/**
 * Scans uploads with ClamAV (clamd) before they touch the disk, using its INSTREAM command: the bytes are sent in
 * length-prefixed chunks and clamd answers "stream: OK" or "stream: <name> FOUND".
 * Without app.clamav.host nothing is scanned (local runs). With it, a clamd that cannot be reached blocks uploads
 * only when app.clamav.required is true; production should set it.
 */
@Slf4j
@Component
public class VirusScanner {

    private static final int CHUNK = 8192;

    private final String host;
    private final int port;
    private final boolean required;
    private final int timeoutMs;

    public VirusScanner(@Value("${app.clamav.host:}") String host, @Value("${app.clamav.port:3310}") int port,
                        @Value("${app.clamav.required:false}") boolean required,
                        @Value("${app.clamav.timeout-ms:15000}") int timeoutMs) {
        this.host = host;
        this.port = port;
        this.required = required;
        this.timeoutMs = timeoutMs;
    }

    /** Throws 422 when clamd finds something, 503 when it must scan and cannot. */
    public void check(InputStream content, String fileName) {
        if (host == null || host.isBlank()) return;
        String answer;
        try {
            answer = scan(content);
        } catch (IOException e) {
            if (required) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Uploads are paused: the virus scanner is not answering");
            log.warn("Virus scanner unreachable at {}:{}, file {} accepted unscanned: {}", host, port, fileName, e.getMessage());
            return;
        }
        if (answer.endsWith("FOUND")) {
            log.warn("Upload {} rejected by virus scan: {}", fileName, answer);
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT, "This file was rejected by the virus scan");
        }
        if (!answer.endsWith("OK")) {
            if (required) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "The virus scan could not finish");
            log.warn("Virus scan of {} gave no verdict ({}), accepted", fileName, answer);
        }
    }

    String scan(InputStream content) throws IOException {
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(host, port), timeoutMs);
            socket.setSoTimeout(timeoutMs);
            DataOutputStream out = new DataOutputStream(socket.getOutputStream());
            out.write("zINSTREAM\0".getBytes(StandardCharsets.US_ASCII));
            byte[] buf = new byte[CHUNK];
            for (int n; (n = content.read(buf)) > 0; ) {
                out.writeInt(n);
                out.write(buf, 0, n);
            }
            out.writeInt(0);
            out.flush();
            ByteArrayOutputStream reply = new ByteArrayOutputStream();
            InputStream in = socket.getInputStream();
            for (int b; (b = in.read()) > 0; ) reply.write(b);
            return reply.toString(StandardCharsets.US_ASCII).trim();
        }
    }
}
