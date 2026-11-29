package com.example.claim.documents;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import static org.junit.jupiter.api.Assertions.*;

class FileValidatorTest {

    private FileValidator validator;

    @BeforeEach
    void setUp() {
        validator = new FileValidator();
    }

    @Test
    void shouldAcceptValidPdf() throws Exception {
        byte[] pdfBytes = new byte[]{0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x34}; // %PDF-1.4
        MockMultipartFile file = new MockMultipartFile("file", "receipt.pdf", "application/pdf", pdfBytes);

        String ext = validator.validateAndGetExtension(file);
        assertEquals("pdf", ext);
    }

    @Test
    void shouldAcceptValidPng() throws Exception {
        byte[] pngBytes = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};
        MockMultipartFile file = new MockMultipartFile("file", "damage.png", "image/png", pngBytes);

        String ext = validator.validateAndGetExtension(file);
        assertEquals("png", ext);
    }

    @Test
    void shouldRejectOversizedFile() {
        byte[] oversized = new byte[5 * 1024 * 1024 + 1]; // 5MB + 1 byte
        oversized[0] = 0x25; oversized[1] = 0x50; oversized[2] = 0x44; oversized[3] = 0x46;
        MockMultipartFile file = new MockMultipartFile("file", "huge.pdf", "application/pdf", oversized);

        IllegalArgumentException ex = assertThrows(
            IllegalArgumentException.class,
            () -> validator.validateAndGetExtension(file)
        );
        assertTrue(ex.getMessage().contains("5MB"));
    }

    @Test
    void shouldRejectSpoofedExeRenamedToPdf() {
        // Windows PE/EXE magic bytes: "MZ" (4D 5A 90 00)
        byte[] exeBytes = new byte[]{0x4D, 0x5A, (byte) 0x90, 0x00, 0x03, 0x00, 0x00, 0x00};
        MockMultipartFile spoofed = new MockMultipartFile("file", "invoice.pdf", "application/pdf", exeBytes);

        IllegalArgumentException ex = assertThrows(
            IllegalArgumentException.class,
            () -> validator.validateAndGetExtension(spoofed)
        );
        assertTrue(ex.getMessage().contains("invalid or disguised"));
    }

    @Test
    void shouldRejectUnsupportedExtension() {
        byte[] scriptBytes = "alert('xss')".getBytes();
        MockMultipartFile file = new MockMultipartFile("file", "script.js", "application/javascript", scriptBytes);

        assertThrows(IllegalArgumentException.class, () -> validator.validateAndGetExtension(file));
    }

    @Test
    void shouldRejectEmptyFile() {
        MockMultipartFile empty = new MockMultipartFile("file", "empty.pdf", "application/pdf", new byte[0]);

        assertThrows(IllegalArgumentException.class, () -> validator.validateAndGetExtension(empty));
    }
}