package com.sms.ai;

import com.sms.shared.tenant.TenantContext;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/ai")
public class AiController {

    private final AiAssistantService assistantService;
    private final KnowledgeChunkService knowledgeChunkService;

    public AiController(
            AiAssistantService assistantService,
            KnowledgeChunkService knowledgeChunkService) {
        this.assistantService = assistantService;
        this.knowledgeChunkService = knowledgeChunkService;
    }

    @PostMapping("/ask")
    @PreAuthorize("!hasRole('SUPER_ADMIN')")
    public AskResponse ask(@Valid @RequestBody AskRequest req) {
        return assistantService.ask(req);
    }

    @PostMapping("/draft-remark")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public DraftTextResponse draftRemark(@Valid @RequestBody DraftRemarkRequest req) {
        return new DraftTextResponse(assistantService.draftRemark(req));
    }

    @PostMapping("/draft-assignment")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public DraftAssignmentResponse draftAssignment(@Valid @RequestBody DraftAssignmentRequest req) {
        return assistantService.draftAssignment(req);
    }

    @PostMapping("/draft-ticket-reply")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public DraftTextResponse draftTicketReply(@Valid @RequestBody DraftTicketReplyRequest req) {
        return new DraftTextResponse(assistantService.draftTicketReply(req.ticketId()));
    }

    @GetMapping("/knowledge")
    @PreAuthorize("!hasRole('SUPER_ADMIN')")
    public KnowledgeChunkService.KnowledgeOverview listKnowledge() {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        boolean isLeader = actor != null && (actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("PRINCIPAL"));
        var overview = knowledgeChunkService.listOverview();
        if (isLeader) {
            return overview;
        }
        return new KnowledgeChunkService.KnowledgeOverview(
                overview.geminiConfigured(),
                overview.chatModel(),
                overview.embedModel(),
                overview.totalChunks(),
                overview.embeddedChunks(),
                List.of()
        );
    }

    @PostMapping("/knowledge")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public KnowledgeChunkService.ChunkSummary addKnowledge(@Valid @RequestBody AddKnowledgeRequest req) {
        return knowledgeChunkService.addCustomDocument(req.title(), req.content(), req.classId());
    }

    @DeleteMapping("/knowledge/{chunkId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public void deleteKnowledge(@PathVariable UUID chunkId) {
        knowledgeChunkService.deleteChunk(chunkId);
    }

    @PostMapping("/knowledge/reindex")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public KnowledgeChunkService.ReindexResult reindex(@RequestBody(required = false) ReindexRequest req) {
        return knowledgeChunkService.reindex(req != null && req.forceAll());
    }

    @GetMapping("/library-search")
    @PreAuthorize("!hasRole('SUPER_ADMIN')")
    public List<UUID> semanticLibrarySearch(@RequestParam String q) {
        return knowledgeChunkService.semanticSearchLibraryBookIds(q, 12);
    }

    public record ChatTurn(String role, String text) {}
    public record AskRequest(@NotBlank String question, List<ChatTurn> history) {}
    public record SourceCitation(String sourceType, String title, String content, double score) {}
    public record AskResponse(String answer, List<SourceCitation> sources, List<String> toolsUsed) {}

    public record DraftRemarkRequest(@NotNull UUID enrollmentId, @NotBlank String category, String hints) {}
    public record DraftAssignmentRequest(@NotBlank String subjectName, @NotBlank String topic, String className) {}
    public record DraftAssignmentResponse(String title, String description) {}
    public record DraftTicketReplyRequest(@NotNull UUID ticketId) {}
    public record DraftTextResponse(String draft) {}

    public record AddKnowledgeRequest(@NotBlank String title, @NotBlank String content, UUID classId) {}
    public record ReindexRequest(boolean forceAll) {}
}
