package com.example.claim.documents;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.*;

/** Talks to a fake clamd that reads the INSTREAM chunks and answers FOUND when it sees the EICAR test string. */
class VirusScannerTest {

    private static final String EICAR = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*";
    private ServerSocket server;
    private volatile String received;

    private int fakeClamd() throws IOException {
        server = new ServerSocket(0);
        Thread t = new Thread(() -> {
            try (Socket s = server.accept()) {
                DataInputStream in = new DataInputStream(s.getInputStream());
                byte[] cmd = new byte[10];
                in.readFully(cmd);
                ByteArrayOutputStream body = new ByteArrayOutputStream();
                for (int n; (n = in.readInt()) > 0; ) body.write(in.readNBytes(n));
                received = new String(cmd, StandardCharsets.US_ASCII) + "|" + body.toString(StandardCharsets.US_ASCII);
                String verdict = body.toString(StandardCharsets.US_ASCII).contains("EICAR") ? "stream: Eicar-Test-Signature FOUND" : "stream: OK";
                s.getOutputStream().write((verdict + "\0").getBytes(StandardCharsets.US_ASCII));
            } catch (IOException ignored) {
            }
        });
        t.setDaemon(true);
        t.start();
        return server.getLocalPort();
    }

    @AfterEach
    void close() throws IOException {
        if (server != null) server.close();
    }

    private static ByteArrayInputStream bytes(String s) {
        return new ByteArrayInputStream(s.getBytes(StandardCharsets.US_ASCII));
    }

    @Test
    void cleanFilePassesAndIsSentAsInstream() throws IOException {
        VirusScanner scanner = new VirusScanner("127.0.0.1", fakeClamd(), true, 5000);
        scanner.check(bytes("%PDF-1.4 a police report"), "report.pdf");
        assertEquals("zINSTREAM\0|%PDF-1.4 a police report", received);
    }

    @Test
    void infectedFileIsRejected() throws IOException {
        VirusScanner scanner = new VirusScanner("127.0.0.1", fakeClamd(), false, 5000);
        var e = assertThrows(ResponseStatusException.class, () -> scanner.check(bytes(EICAR), "eicar.pdf"));
        assertEquals(422, e.getStatusCode().value());
    }

    @Test
    void unreachableScannerBlocksOnlyWhenRequired() throws IOException {
        int closedPort;
        try (ServerSocket s = new ServerSocket(0)) { closedPort = s.getLocalPort(); }
        var e = assertThrows(ResponseStatusException.class,
            () -> new VirusScanner("127.0.0.1", closedPort, true, 1000).check(bytes("x"), "a.pdf"));
        assertEquals(503, e.getStatusCode().value());
        assertDoesNotThrow(() -> new VirusScanner("127.0.0.1", closedPort, false, 1000).check(bytes("x"), "a.pdf"));
    }

    @Test
    void noHostMeansNoScan() {
        assertDoesNotThrow(() -> new VirusScanner("", 3310, true, 1000).check(bytes(EICAR), "a.pdf"));
    }
}
