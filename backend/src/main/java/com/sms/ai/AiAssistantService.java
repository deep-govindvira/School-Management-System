package com.sms.ai;

import com.sms.ai.mcp.SchoolMcpClientService;
import com.sms.attendance.AttendanceRecord;
import com.sms.attendance.AttendanceRecordRepository;
import com.sms.audit.AuditService;
import com.sms.catalog.CatalogService;
import com.sms.enrollments.StudentEnrollment;
import com.sms.enrollments.StudentEnrollmentRepository;
import com.sms.exams.ExamMark;
import com.sms.exams.ExamMarkRepository;
import com.sms.identity.User;
import com.sms.identity.UserRepository;
import com.sms.notices.NoticeService;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import com.sms.tickets.SupportTicket;
import com.sms.tickets.SupportTicketRepository;
import io.modelcontextprotocol.spec.McpSchema;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class AiAssistantService {

    private final GeminiClient geminiClient;
    private final AiRateLimiter rateLimiter;
    private final SchoolMcpClientService mcpClientService;
    private final NoticeService noticeService;
    private final CatalogService catalogService;
    private final SupportTicketRepository ticketRepository;
    private final StudentEnrollmentRepository enrollmentRepository;
    private final AttendanceRecordRepository attendanceRepository;
    private final ExamMarkRepository examMarkRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    public AiAssistantService(
            GeminiClient geminiClient,
            AiRateLimiter rateLimiter,
            SchoolMcpClientService mcpClientService,
            NoticeService noticeService,
            CatalogService catalogService,
            SupportTicketRepository ticketRepository,
            StudentEnrollmentRepository enrollmentRepository,
            AttendanceRecordRepository attendanceRepository,
            ExamMarkRepository examMarkRepository,
            UserRepository userRepository,
            AuditService auditService) {
        this.geminiClient = geminiClient;
        this.rateLimiter = rateLimiter;
        this.mcpClientService = mcpClientService;
        this.noticeService = noticeService;
        this.catalogService = catalogService;
        this.ticketRepository = ticketRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.attendanceRepository = attendanceRepository;
        this.examMarkRepository = examMarkRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    public AiController.AiStatusResponse getStatus() {
        return new AiController.AiStatusResponse(geminiClient.isConfigured(), geminiClient.getChatModel());
    }

    public AiController.AskResponse ask(AiController.AskRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        if (actor != null) {
            rateLimiter.checkAndIncrement(tenantId, actor.userId());
        }

        String systemPrompt = """
                You are VidyaSetu AI, a helpful assistant for an Indian school management portal.
                Current user: %s (%s), Roles: %s.
                Rules:
                - Answer concisely, politely, and accurately in INR (₹) for fees when applicable.
                - Use your live tools to look up real-time school data (notices, events, fees, marks, attendance, timetable, homework, library books, subjects/fee heads, question papers, tickets, KPIs) before answering factual questions.
                - Only state facts returned via live tool calls. Never fabricate student marks, attendance numbers, fee dues, events, or school policies.
                - Never mention internal tool names, database function names, or bracketed source tags in your response.
                - If requested data is empty or unavailable from tools, say so clearly.
                """.formatted(
                actor != null ? actor.fullName() : "School User",
                actor != null ? actor.email() : "",
                actor != null ? String.join(", ", actor.roles()) : ""
        );

        List<Map<String, Object>> contents = new ArrayList<>();
        if (req.history() != null) {
            for (AiController.ChatTurn turn : req.history()) {
                String role = "assistant".equalsIgnoreCase(turn.role()) ? "model" : "user";
                contents.add(Map.of("role", role, "parts", List.of(Map.of("text", turn.text()))));
            }
        }
        contents.add(Map.of("role", "user", "parts", List.of(Map.of("text", req.question().trim()))));

        List<McpSchema.Tool> mcpTools = mcpClientService.listAuthorizedTools();
        List<Map<String, Object>> declarations = toGeminiDeclarations(mcpTools);
        int toolCallCount = 0;
        Map<String, Object> response = null;

        for (int step = 0; step < 5; step++) {
            response = geminiClient.generateContent(systemPrompt, contents, declarations);
            Map<String, Object> modelContent = GeminiClient.extractCandidateContent(response);
            List<Map<String, Object>> parts = GeminiClient.extractParts(modelContent);
            List<Map<String, Object>> calls = parts.stream()
                    .filter(p -> p.get("functionCall") instanceof Map<?, ?>)
                    .toList();
            if (calls.isEmpty()) {
                break;
            }
            contents.add(modelContent);
            List<Map<String, Object>> toolResponses = new ArrayList<>();
            for (Map<String, Object> part : calls) {
                Map<?, ?> fnCall = (Map<?, ?>) part.get("functionCall");
                String fnName = String.valueOf(fnCall.get("name"));
                Map<String, Object> fnArgs = fnCall.get("args") instanceof Map<?, ?> rawArgs
                        ? toStringKeyMap(rawArgs)
                        : Map.of();
                toolCallCount++;
                Object result = mcpClientService.callTool(fnName, fnArgs);
                toolResponses.add(Map.of(
                        "functionResponse", Map.of(
                                "name", fnName,
                                "response", Map.of("result", result)
                        )
                ));
            }
            contents.add(Map.of("role", "user", "parts", toolResponses));
        }

        String answer = GeminiClient.extractFirstText(response != null ? response : Map.of());
        auditService.record("AI_ASSISTANT_QUERY", "AI", "ASK",
                "Asked AI assistant (" + toolCallCount + " MCP tool calls)");

        return new AiController.AskResponse(answer);
    }

    public String draftRemark(AiController.DraftRemarkRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        if (actor != null) {
            rateLimiter.checkAndIncrement(tenantId, actor.userId());
        }

        StudentEnrollment en = enrollmentRepository.findById(req.enrollmentId())
                .orElseThrow(() -> new DomainNotFoundException("Student enrollment not found"));
        User student = userRepository.findById(en.getStudentUserId()).orElse(null);
        List<AttendanceRecord> attendance = attendanceRepository.findByEnrollmentIdInOrderByAttendanceDateDesc(List.of(en.getId()));
        long attended = attendance.stream().filter(r -> "PRESENT".equals(r.getStatus()) || "LATE".equals(r.getStatus())).count();
        String attendanceSummary = attendance.isEmpty()
                ? "No attendance recorded yet"
                : attended + "/" + attendance.size() + " days attended (" + Math.round((attended * 1000.0) / attendance.size()) / 10.0 + "%)";

        List<ExamMark> marks = examMarkRepository.findByEnrollmentIdInOrderByExamNameAscSubjectNameAsc(List.of(en.getId()));
        String marksSummary = marks.isEmpty()
                ? "No exam marks entered yet"
                : marks.stream()
                        .map(m -> m.getExamName() + " - " + m.getSubjectName() + ": " + m.getMarksObtained() + "/" + m.getMaxMarks())
                        .collect(Collectors.joining("; "));

        String sys = "You draft concise, warm, constructive Indian school PTM/student remarks for parents (2 to 3 sentences max, plain text).";
        String userPrompt = "Student: %s (Roll %s)\nCategory: %s\nAttendance: %s\nRecent Marks: %s\nTeacher hint: %s\nWrite a helpful remark:"
                .formatted(
                        student != null ? student.getFullName() : "Student",
                        en.getRollNumber(),
                        req.category(),
                        attendanceSummary,
                        marksSummary,
                        req.hints() != null && !req.hints().isBlank() ? req.hints().trim() : "General progress update"
                );
        String draft = geminiClient.generateText(sys, userPrompt);
        auditService.record("AI_DRAFT_GENERATED", "AI", "REMARK", "Drafted remark for roll " + en.getRollNumber());
        return draft;
    }

    public AiController.DraftAssignmentResponse draftAssignment(AiController.DraftAssignmentRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        if (actor != null) {
            rateLimiter.checkAndIncrement(tenantId, actor.userId());
        }

        String sys = """
                You create structured school homework instructions in India (CBSE/ICSE style).
                Format output cleanly as:
                TITLE: <short crisp title>
                DESCRIPTION: <3-5 bullet points or exercises, concise and practical>
                """;
        String prompt = "Subject: %s\nClass: %s\nTopic / Teacher Prompt: %s"
                .formatted(req.subjectName(), req.className() != null ? req.className() : "School Class", req.topic());
        String raw = geminiClient.generateText(sys, prompt);

        String title = req.topic().trim();
        String description = raw;
        for (String line : raw.split("\n", 2)) {
            if (line.toUpperCase().startsWith("TITLE:")) {
                title = line.substring(6).trim();
                int idx = raw.toUpperCase().indexOf("DESCRIPTION:");
                if (idx >= 0) {
                    description = raw.substring(idx + 12).trim();
                }
            }
        }
        auditService.record("AI_DRAFT_GENERATED", "AI", "ASSIGNMENT", "Drafted homework for " + req.subjectName());
        return new AiController.DraftAssignmentResponse(title, description);
    }

    public String draftTicketReply(UUID ticketId) {
        UUID tenantId = TenantContext.requireTenantId();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        if (actor != null) {
            rateLimiter.checkAndIncrement(tenantId, actor.userId());
        }

        SupportTicket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new DomainNotFoundException("Support ticket not found"));

        String noticesCtx = noticeService.listNotices().stream()
                .limit(4)
                .map(n -> "- Notice: " + n.title() + " (" + n.body() + ")")
                .collect(Collectors.joining("\n"));
        String feeCtx = catalogService.getOverview().feeTemplates().stream()
                .limit(5)
                .map(f -> "- Fee Head: " + f.title() + " (INR " + (f.amountMinor() / 100.0) + ")")
                .collect(Collectors.joining("\n"));
        String context = List.of(noticesCtx, feeCtx).stream()
                .filter(s -> !s.isBlank())
                .collect(Collectors.joining("\n"));

        String sys = "You draft polite, concise school office responses to parent/student helpdesk tickets (2 to 3 sentences, plain text).";
        String prompt = "Category: %s\nTicket Subject: %s\nTicket Details: %s\nRelevant School Info:\n%s"
                .formatted(ticket.getCategory(), ticket.getSubject(), ticket.getDescription(),
                        context.isEmpty() ? "(None)" : context);
        String draft = geminiClient.generateText(sys, prompt);
        auditService.record("AI_DRAFT_GENERATED", "AI", "TICKET", "Drafted response for ticket '" + ticket.getSubject() + "'");
        return draft;
    }

    private static List<Map<String, Object>> toGeminiDeclarations(List<McpSchema.Tool> mcpTools) {
        List<Map<String, Object>> declarations = new ArrayList<>();
        for (McpSchema.Tool tool : mcpTools) {
            Map<String, Object> decl = new LinkedHashMap<>();
            decl.put("name", tool.name());
            if (tool.description() != null && !tool.description().isBlank()) {
                decl.put("description", tool.description());
            }
            decl.put("parameters", toGeminiParameters(tool.inputSchema()));
            declarations.add(decl);
        }
        return declarations;
    }

    private static Map<String, Object> toGeminiParameters(Map<String, Object> inputSchema) {
        Map<String, Object> params = new LinkedHashMap<>();
        String rawType = inputSchema != null && inputSchema.get("type") != null
                ? String.valueOf(inputSchema.get("type")).toUpperCase(Locale.ROOT)
                : "OBJECT";
        params.put("type", rawType);
        Object rawProps = inputSchema != null ? inputSchema.get("properties") : null;
        params.put("properties", rawProps instanceof Map<?, ?> propsMap ? toStringKeyMap(propsMap) : Map.of());
        if (inputSchema != null && inputSchema.get("required") instanceof List<?> reqList && !reqList.isEmpty()) {
            params.put("required", reqList.stream().map(String::valueOf).toList());
        }
        return params;
    }

    private static Map<String, Object> toStringKeyMap(Map<?, ?> source) {
        Map<String, Object> copy = new LinkedHashMap<>();
        source.forEach((k, v) -> copy.put(String.valueOf(k), v));
        return copy;
    }
}
