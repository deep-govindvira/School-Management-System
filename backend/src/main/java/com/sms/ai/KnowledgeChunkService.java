package com.sms.ai;

import com.sms.audit.AuditService;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class KnowledgeChunkService {

    private static final Logger log = LoggerFactory.getLogger(KnowledgeChunkService.class);

    private final JdbcTemplate jdbcTemplate;
    private final GeminiClient geminiClient;
    private final StringRedisTemplate redisTemplate;
    private final AuditService auditService;

    public KnowledgeChunkService(
            JdbcTemplate jdbcTemplate,
            GeminiClient geminiClient,
            StringRedisTemplate redisTemplate,
            AuditService auditService) {
        this.jdbcTemplate = jdbcTemplate;
        this.geminiClient = geminiClient;
        this.redisTemplate = redisTemplate;
        this.auditService = auditService;
    }

    public record ChunkHit(UUID id, String sourceType, UUID sourceId, String title, String content, double score) {}

    public record ChunkSummary(UUID id, String sourceType, String title, String content, boolean embedded, String updatedAt) {}

    public record KnowledgeOverview(
            boolean geminiConfigured,
            String chatModel,
            String embedModel,
            int totalChunks,
            int embeddedChunks,
            List<ChunkSummary> chunks
    ) {}

    public record ReindexResult(int totalChunks, int newlyEmbedded, int embeddedChunks) {}

    @Transactional
    public void upsertSourceChunk(
            UUID tenantId, String sourceType, UUID sourceId, UUID classId, String title, String content) {
        if (tenantId == null || sourceId == null) {
            return;
        }
        String vecLiteral = null;
        if (geminiClient.isConfigured()) {
            try {
                vecLiteral = toVectorLiteral(geminiClient.embedText(title + "\n" + content, "RETRIEVAL_DOCUMENT"));
            } catch (Exception ex) {
                log.debug("Deferred embedding for {} {}: {}", sourceType, sourceId, ex.getMessage());
            }
        }

        jdbcTemplate.update(
                """
                INSERT INTO ai_knowledge_chunks (id, tenant_id, source_type, source_id, class_id, title, content, embedding, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, CAST(? AS vector), NOW())
                ON CONFLICT (tenant_id, source_type, source_id) WHERE source_id IS NOT NULL
                DO UPDATE SET class_id = EXCLUDED.class_id,
                              title = EXCLUDED.title,
                              content = EXCLUDED.content,
                              embedding = COALESCE(EXCLUDED.embedding, ai_knowledge_chunks.embedding),
                              updated_at = NOW()
                """,
                UUID.randomUUID(), tenantId, sourceType, sourceId, classId, title, content, vecLiteral
        );
    }

    @Transactional
    public void deleteSourceChunk(UUID tenantId, String sourceType, UUID sourceId) {
        if (tenantId == null || sourceId == null) {
            return;
        }
        jdbcTemplate.update(
                "DELETE FROM ai_knowledge_chunks WHERE tenant_id = ? AND source_type = ? AND source_id = ?",
                tenantId, sourceType, sourceId
        );
    }

    @Transactional
    public ChunkSummary addCustomDocument(String rawTitle, String rawContent, UUID classId) {
        UUID tenantId = TenantContext.requireTenantId();
        String title = rawTitle.trim();
        String content = rawContent.trim();
        String vecLiteral = null;
        if (geminiClient.isConfigured()) {
            try {
                vecLiteral = toVectorLiteral(geminiClient.embedText(title + "\n" + content, "RETRIEVAL_DOCUMENT"));
            } catch (Exception ex) {
                log.debug("Deferred embedding for custom doc: {}", ex.getMessage());
            }
        }
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO ai_knowledge_chunks (id, tenant_id, source_type, source_id, class_id, title, content, embedding, updated_at)
                VALUES (?, ?, 'CUSTOM_DOC', NULL, ?, ?, ?, CAST(? AS vector), NOW())
                """,
                id, tenantId, classId, title, content, vecLiteral
        );
        auditService.record("AI_KNOWLEDGE_ADDED", "AI_KNOWLEDGE", id.toString(),
                "Added school knowledge document: '" + title + "'");
        return new ChunkSummary(id, "CUSTOM_DOC", title, content, vecLiteral != null, "Just now");
    }

    @Transactional
    public void deleteChunk(UUID chunkId) {
        int rows = jdbcTemplate.update("DELETE FROM ai_knowledge_chunks WHERE id = ?", chunkId);
        if (rows == 0) {
            throw new DomainNotFoundException("Knowledge document not found");
        }
        auditService.record("AI_KNOWLEDGE_DELETED", "AI_KNOWLEDGE", chunkId.toString(),
                "Deleted custom knowledge chunk");
    }

    public KnowledgeOverview listOverview() {
        List<ChunkSummary> chunks = jdbcTemplate.query(
                """
                SELECT id, source_type, title, content, (embedding IS NOT NULL) AS embedded, updated_at::text
                FROM ai_knowledge_chunks
                ORDER BY updated_at DESC
                """,
                (rs, _n) -> new ChunkSummary(
                        UUID.fromString(rs.getString("id")),
                        rs.getString("source_type"),
                        rs.getString("title"),
                        rs.getString("content"),
                        rs.getBoolean("embedded"),
                        rs.getString("updated_at")
                )
        );
        int embedded = (int) chunks.stream().filter(ChunkSummary::embedded).count();
        return new KnowledgeOverview(
                geminiClient.isConfigured(),
                geminiClient.getChatModel(),
                geminiClient.getEmbedModel(),
                chunks.size(),
                embedded,
                chunks
        );
    }

    @Transactional
    public ReindexResult reindex(boolean forceAll) {
        TenantContext.requireTenantId();
        String sql = forceAll
                ? "SELECT id, title, content FROM ai_knowledge_chunks"
                : "SELECT id, title, content FROM ai_knowledge_chunks WHERE embedding IS NULL";
        List<Map<String, Object>> targets = jdbcTemplate.queryForList(sql);

        int updated = 0;
        if (!targets.isEmpty()) {
            // Test Gemini configuration cleanly before looping
            for (Map<String, Object> row : targets) {
                UUID id = UUID.fromString(row.get("id").toString());
                String title = String.valueOf(row.get("title"));
                String content = String.valueOf(row.get("content"));
                float[] vec = geminiClient.embedText(title + "\n" + content, "RETRIEVAL_DOCUMENT");
                jdbcTemplate.update(
                        "UPDATE ai_knowledge_chunks SET embedding = CAST(? AS vector), updated_at = NOW() WHERE id = ?",
                        toVectorLiteral(vec), id
                );
                updated++;
            }
        }

        Integer total = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM ai_knowledge_chunks", Integer.class);
        Integer embedded = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM ai_knowledge_chunks WHERE embedding IS NOT NULL", Integer.class);
        auditService.record("AI_KNOWLEDGE_REINDEXED", "AI_KNOWLEDGE", "REINDEX",
                "Embedded " + updated + " knowledge chunks (" + (embedded != null ? embedded : 0) + "/" + (total != null ? total : 0) + " total)");
        return new ReindexResult(total != null ? total : 0, updated, embedded != null ? embedded : 0);
    }

    public List<ChunkHit> searchRelevantChunks(
            String query, Set<UUID> visibleClassIds, TenantContext.ActorPrincipal actor, int limit) {
        Map<UUID, ChunkHit> merged = new LinkedHashMap<>();

        if (geminiClient.isConfigured()) {
            Integer embeddedCount = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM ai_knowledge_chunks WHERE embedding IS NOT NULL", Integer.class);
            if (embeddedCount != null && embeddedCount > 0) {
                String qVec = getOrComputeQueryVector(query);
                List<ChunkHit> vectorHits = jdbcTemplate.query(
                        """
                        SELECT id, source_type, source_id, class_id, title, content,
                               GREATEST(0.0, 1.0 - (embedding <=> CAST(? AS vector))) AS score
                        FROM ai_knowledge_chunks
                        WHERE embedding IS NOT NULL
                        ORDER BY embedding <=> CAST(? AS vector)
                        LIMIT ?
                        """,
                        (rs, _n) -> mapHit(rs),
                        qVec, qVec, limit * 2
                );
                for (ChunkHit hit : vectorHits) {
                    if (isVisible(hit, visibleClassIds, actor) && merged.size() < limit) {
                        merged.put(hit.id(), hit);
                    }
                }
            }
        }

        // Keyword fallback / supplement for non-embedded chunks or exact ISBN/term matches
        if (merged.size() < limit) {
            String pattern = "%" + query.trim() + "%";
            List<ChunkHit> kwHits = jdbcTemplate.query(
                    """
                    SELECT id, source_type, source_id, class_id, title, content, 0.5 AS score
                    FROM ai_knowledge_chunks
                    WHERE title ILIKE ? OR content ILIKE ?
                    ORDER BY updated_at DESC
                    LIMIT ?
                    """,
                    (rs, _n) -> mapHit(rs),
                    pattern, pattern, limit * 2
            );
            for (ChunkHit hit : kwHits) {
                if (isVisible(hit, visibleClassIds, actor) && !merged.containsKey(hit.id()) && merged.size() < limit) {
                    merged.put(hit.id(), hit);
                }
            }
        }

        return new ArrayList<>(merged.values());
    }

    public List<UUID> semanticSearchLibraryBookIds(String query, int limit) {
        List<UUID> ids = new ArrayList<>();
        if (geminiClient.isConfigured()) {
            Integer embeddedBooks = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM ai_knowledge_chunks WHERE source_type = 'LIBRARY_BOOK' AND embedding IS NOT NULL",
                    Integer.class);
            if (embeddedBooks != null && embeddedBooks > 0) {
                String qVec = getOrComputeQueryVector(query);
                ids.addAll(jdbcTemplate.query(
                        """
                        SELECT source_id
                        FROM ai_knowledge_chunks
                        WHERE source_type = 'LIBRARY_BOOK' AND source_id IS NOT NULL AND embedding IS NOT NULL
                        ORDER BY embedding <=> CAST(? AS vector)
                        LIMIT ?
                        """,
                        (rs, _n) -> UUID.fromString(rs.getString("source_id")),
                        qVec, limit
                ));
            }
        }
        String pattern = "%" + query.trim() + "%";
        List<UUID> kwIds = jdbcTemplate.query(
                """
                SELECT source_id
                FROM ai_knowledge_chunks
                WHERE source_type = 'LIBRARY_BOOK' AND source_id IS NOT NULL
                  AND (title ILIKE ? OR content ILIKE ?)
                LIMIT ?
                """,
                (rs, _n) -> UUID.fromString(rs.getString("source_id")),
                pattern, pattern, limit
        );
        for (UUID id : kwIds) {
            if (!ids.contains(id) && ids.size() < limit) {
                ids.add(id);
            }
        }
        return ids;
    }

    private boolean isVisible(ChunkHit hit, Set<UUID> visibleClassIds, TenantContext.ActorPrincipal actor) {
        if ("NOTICE".equals(hit.sourceType()) && actor != null) {
            boolean isManager = actor.hasRole("PRINCIPAL") || actor.hasRole("SCHOOL_ADMIN");
            boolean isStaff = actor.hasRole("TEACHER") || actor.hasRole("ACCOUNTANT") || actor.hasRole("LIBRARIAN");
            if (hit.content().startsWith("School Notice (STAFF):") && !(isManager || isStaff)) {
                return false;
            }
            if (hit.content().startsWith("School Notice (PARENTS_STUDENTS):") && isStaff && !isManager) {
                return false;
            }
        }
        if (visibleClassIds == null) {
            return true;
        }
        List<String> rows = jdbcTemplate.query(
                "SELECT class_id::text FROM ai_knowledge_chunks WHERE id = ?",
                (rs, _n) -> rs.getString(1),
                hit.id()
        );
        if (rows.isEmpty() || rows.getFirst() == null) {
            return true;
        }
        return visibleClassIds.contains(UUID.fromString(rows.getFirst()));
    }

    private String getOrComputeQueryVector(String query) {
        String key = "sms:ai:qemb:" + sha256(query.trim().toLowerCase());
        try {
            String cached = redisTemplate.opsForValue().get(key);
            if (cached != null && !cached.isBlank()) {
                return cached;
            }
        } catch (Exception ignored) {
            // Valkey optional fallback
        }
        float[] vec = geminiClient.embedText(query.trim(), "RETRIEVAL_QUERY");
        String literal = toVectorLiteral(vec);
        try {
            redisTemplate.opsForValue().set(key, literal, Duration.ofMinutes(15));
        } catch (Exception ignored) {
            // Valkey optional fallback
        }
        return literal;
    }

    private static ChunkHit mapHit(ResultSet rs) throws SQLException {
        String sid = rs.getString("source_id");
        return new ChunkHit(
                UUID.fromString(rs.getString("id")),
                rs.getString("source_type"),
                sid != null ? UUID.fromString(sid) : null,
                rs.getString("title"),
                rs.getString("content"),
                rs.getDouble("score")
        );
    }

    private static String toVectorLiteral(float[] vec) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < vec.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(vec[i]);
        }
        sb.append(']');
        return sb.toString();
    }

    private static String sha256(String input) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception e) {
            return Integer.toHexString(input.hashCode());
        }
    }
}
