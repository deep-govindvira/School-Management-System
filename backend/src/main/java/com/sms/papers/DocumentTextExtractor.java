package com.sms.papers;

import org.apache.poi.hwpf.HWPFDocument;
import org.apache.poi.hwpf.extractor.WordExtractor;
import org.apache.poi.xwpf.extractor.XWPFWordExtractor;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Normalizes teacher-uploaded study materials (images, PDFs, .docx, legacy .doc, and plain text)
 * into Gemini multimodal parts.
 */
@Component
public class DocumentTextExtractor {

    private static final int MAX_TEXT_CHARS = 40_000;
    private static final Set<String> IMAGE_MIMES = Set.of("image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif");

    public record ExtractedSource(
            String fileName,
            String mimeType,
            Map<String, Object> geminiPart
    ) {}

    public ExtractedSource extractForGemini(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Please select an image, PDF, Word (.doc/.docx), or text document to upload.");
        }
        String fileName = file.getOriginalFilename() != null ? file.getOriginalFilename().trim() : "document";
        String lower = fileName.toLowerCase(Locale.ROOT);
        String rawMime = file.getContentType() != null ? file.getContentType().toLowerCase(Locale.ROOT) : "";
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new IllegalArgumentException("Could not read uploaded file bytes.");
        }

        // 1. Images & PDFs go directly to Gemini 2.5 Flash native multimodal inlineData
        String resolvedInlineMime = resolveInlineMime(lower, rawMime);
        if (resolvedInlineMime != null) {
            String base64 = Base64.getEncoder().encodeToString(bytes);
            return new ExtractedSource(
                    fileName,
                    resolvedInlineMime,
                    Map.of("inlineData", Map.of("mimeType", resolvedInlineMime, "data", base64))
            );
        }

        // 2. Modern Word (.docx)
        if (lower.endsWith(".docx") || rawMime.contains("wordprocessingml")) {
            String text = extractDocx(bytes);
            if (text.isBlank()) {
                throw new IllegalArgumentException("The uploaded .docx file appears to have no readable text.");
            }
            return new ExtractedSource(
                    fileName,
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                    Map.of("text", "Source Document (" + fileName + "):\n" + truncate(text))
            );
        }

        // 3. Legacy Binary Word (.doc)
        if (lower.endsWith(".doc") || "application/msword".equals(rawMime)) {
            String text = extractLegacyDoc(bytes);
            if (text.isBlank()) {
                throw new IllegalArgumentException("The uploaded .doc file appears to have no readable text.");
            }
            return new ExtractedSource(
                    fileName,
                    "application/msword",
                    Map.of("text", "Source Document (" + fileName + "):\n" + truncate(text))
            );
        }

        // 4. Plain text / Markdown / CSV
        if (lower.endsWith(".txt") || lower.endsWith(".md") || lower.endsWith(".csv") || rawMime.startsWith("text/")) {
            String text = new String(bytes, StandardCharsets.UTF_8).trim();
            if (text.isBlank()) {
                throw new IllegalArgumentException("The uploaded text file is empty.");
            }
            return new ExtractedSource(
                    fileName,
                    rawMime.isBlank() ? "text/plain" : rawMime,
                    Map.of("text", "Source Document (" + fileName + "):\n" + truncate(text))
            );
        }

        throw new IllegalArgumentException(
                "Unsupported file type '" + fileName + "'. Supported formats: PNG, JPG, WEBP, GIF, PDF, DOC, DOCX, TXT, MD, CSV.");
    }

    private String resolveInlineMime(String lowerName, String rawMime) {
        if (lowerName.endsWith(".pdf") || "application/pdf".equals(rawMime)) {
            return "application/pdf";
        }
        if (lowerName.endsWith(".png") || "image/png".equals(rawMime)) {
            return "image/png";
        }
        if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg") || "image/jpeg".equals(rawMime) || "image/jpg".equals(rawMime)) {
            return "image/jpeg";
        }
        if (lowerName.endsWith(".webp") || "image/webp".equals(rawMime)) {
            return "image/webp";
        }
        if (lowerName.endsWith(".gif") || "image/gif".equals(rawMime)) {
            return "image/gif";
        }
        if (IMAGE_MIMES.contains(rawMime)) {
            return "image/jpg".equals(rawMime) ? "image/jpeg" : rawMime;
        }
        return null;
    }

    private String extractDocx(byte[] bytes) {
        try (XWPFDocument doc = new XWPFDocument(new ByteArrayInputStream(bytes));
             XWPFWordExtractor extractor = new XWPFWordExtractor(doc)) {
            return extractor.getText() != null ? extractor.getText().trim() : "";
        } catch (Exception ex) {
            throw new IllegalArgumentException("Could not parse .docx document: " + ex.getMessage());
        }
    }

    private String extractLegacyDoc(byte[] bytes) {
        try (HWPFDocument doc = new HWPFDocument(new ByteArrayInputStream(bytes));
             WordExtractor extractor = new WordExtractor(doc)) {
            return extractor.getText() != null ? extractor.getText().trim() : "";
        } catch (Exception ex) {
            throw new IllegalArgumentException("Could not parse legacy .doc document: " + ex.getMessage());
        }
    }

    private String truncate(String text) {
        return text.length() <= MAX_TEXT_CHARS ? text : text.substring(0, MAX_TEXT_CHARS);
    }
}
