package com.sms.ai;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/ai")
public class AiController {

    private final AiAssistantService assistantService;

    public AiController(AiAssistantService assistantService) {
        this.assistantService = assistantService;
    }

    @GetMapping("/status")
    @PreAuthorize("!hasRole('SUPER_ADMIN')")
    public AiStatusResponse status() {
        return assistantService.getStatus();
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

    public record AiStatusResponse(boolean geminiConfigured, String chatModel) {}
    public record ChatTurn(String role, String text) {}
    public record AskRequest(@NotBlank String question, List<ChatTurn> history) {}
    public record AskResponse(String answer) {}

    public record DraftRemarkRequest(@NotNull UUID enrollmentId, @NotBlank String category, String hints) {}
    public record DraftAssignmentRequest(@NotBlank String subjectName, @NotBlank String topic, String className) {}
    public record DraftAssignmentResponse(String title, String description) {}
    public record DraftTicketReplyRequest(@NotNull UUID ticketId) {}
    public record DraftTextResponse(String draft) {}
}
