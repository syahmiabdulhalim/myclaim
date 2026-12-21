package com.example.claim.documents;

import com.example.claim.claims.ClaimService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ClaimDocumentController {

    private final ClaimDocumentRepository documentRepository;
    private final FileValidator fileValidator;
    private final VirusScanner virusScanner;
    private final ClaimService claimService;

    @Value("${app.upload.dir:uploads}")
    private String uploadDir;

    @PostMapping("/claims/{claimId}/documents")
    @PreAuthorize("hasAnyRole('CLAIMANT', 'STAFF', 'MANAGER')")
    public ClaimDocument upload(
            @PathVariable UUID claimId,
            @RequestParam("file") MultipartFile file,
            Authentication auth) throws IOException {

        claimService.getClaimForUser(claimId, auth);
        String safeExt = fileValidator.validateAndGetExtension(file);
        try (var content = file.getInputStream()) {
            virusScanner.check(content, file.getOriginalFilename());
        }

        Path dirPath = Paths.get(uploadDir, claimId.toString()).toAbsolutePath().normalize();
        Files.createDirectories(dirPath);

        String storedName = UUID.randomUUID() + "." + safeExt;
        Path targetPath = dirPath.resolve(storedName).normalize();
        if (!targetPath.startsWith(dirPath)) {
            throw new IllegalArgumentException("Invalid storage path.");
        }

        Files.copy(file.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);

        String displayName = Path.of(file.getOriginalFilename()).getFileName().toString()
                .replaceAll("[^a-zA-Z0-9._-]", "_");

        ClaimDocument doc = new ClaimDocument();
        doc.setClaimId(claimId);
        doc.setFileName(displayName);
        doc.setContentType(file.getContentType());
        doc.setFileSize(file.getSize());
        doc.setStoragePath(targetPath.toString());
        doc.setUploadedBy(auth.getName());

        return documentRepository.save(doc);
    }

    @GetMapping("/claims/{claimId}/documents")
    @PreAuthorize("hasAnyRole('CLAIMANT', 'STAFF', 'MANAGER')")
    public List<ClaimDocument> list(@PathVariable UUID claimId, Authentication auth) {
        claimService.getClaimForUser(claimId, auth);
        return documentRepository.findByClaimIdOrderByUploadedAtDesc(claimId);
    }

    @GetMapping("/documents/{docId}/download")
    @PreAuthorize("hasAnyRole('CLAIMANT', 'STAFF', 'MANAGER')")
    public ResponseEntity<Resource> download(@PathVariable UUID docId, Authentication auth) throws IOException {
        ClaimDocument doc = documentRepository.findById(docId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document not found"));
        claimService.getClaimForUser(doc.getClaimId(), auth);

        Path path = Paths.get(doc.getStoragePath());
        Resource resource = new UrlResource(path.toUri());

        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(doc.getContentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + doc.getFileName() + "\"")
                .body(resource);
    }
}