package com.example.claim.documents;

import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import java.util.Set;

@Component
public class FileValidator {

    private static final long MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of("pdf", "jpg", "jpeg", "png");

    private static final Map<String, Set<String>> ALLOWED_MIME_TYPES = Map.of(
        "pdf",  Set.of("application/pdf"),
        "jpg",  Set.of("image/jpeg"),
        "jpeg", Set.of("image/jpeg"),
        "png",  Set.of("image/png")
    );

    public String validateAndGetExtension(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("File cannot be empty.");
        }

        if (file.getSize() > MAX_FILE_SIZE) {
            throw new IllegalArgumentException("File exceeds maximum allowed size of 5MB.");
        }

        String originalName = file.getOriginalFilename();
        if (originalName == null || !originalName.contains(".")) {
            throw new IllegalArgumentException("Invalid file name or missing extension.");
        }

        String ext = originalName.substring(originalName.lastIndexOf('.') + 1).toLowerCase();
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw new IllegalArgumentException("Unsupported file type. Allowed: PDF, JPG, PNG.");
        }

        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_MIME_TYPES.get(ext).contains(contentType.toLowerCase())) {
            throw new IllegalArgumentException("File MIME type does not match its extension.");
        }

        if (!matchesMagicBytes(file, ext)) {
            throw new IllegalArgumentException("File content is invalid or disguised.");
        }

        return ext;
    }

    private boolean matchesMagicBytes(MultipartFile file, String ext) throws IOException {
        byte[] header = new byte[8];
        try (InputStream is = file.getInputStream()) {
            int read = is.read(header);
            if (read < 4) return false;
        }

        return switch (ext) {
            // PDF: %PDF (25 50 44 46)
            case "pdf" -> header[0] == 0x25 && header[1] == 0x50 && header[2] == 0x44 && header[3] == 0x46;
            // JPEG: FF D8 FF
            case "jpg", "jpeg" -> (header[0] & 0xFF) == 0xFF && (header[1] & 0xFF) == 0xD8 && (header[2] & 0xFF) == 0xFF;
            // PNG: 89 50 4E 47 0D 0A 1A 0A
            case "png" -> (header[0] & 0xFF) == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47;
            default -> false;
        };
    }
}