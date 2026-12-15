package com.sms.ai;

import com.sms.assignments.AssignmentService;
import com.sms.attendance.AttendanceRecord;
import com.sms.attendance.AttendanceRecordRepository;
import com.sms.attendance.AttendanceService;
import com.sms.audit.AuditService;
import com.sms.catalog.CatalogService;
import com.sms.dashboard.SchoolDashboardService;
import com.sms.enrollments.StudentEnrollment;
import com.sms.enrollments.StudentEnrollmentRepository;
import com.sms.events.EventService;
import com.sms.exams.ExamMark;
import com.sms.exams.ExamMarkRepository;
import com.sms.exams.ExamService;
import com.sms.fees.FeeService;
import com.sms.identity.User;
import com.sms.identity.UserRepository;
import com.sms.library.LibraryService;
import com.sms.notices.NoticeService;
import com.sms.papers.QuestionPaperService;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import com.sms.tickets.SupportTicket;
import com.sms.tickets.SupportTicketRepository;
import com.sms.tickets.SupportTicketService;
import com.sms.timetable.TimetableService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class AiAssistantService {

    private final GeminiClient geminiClient;
    private final AiRateLimiter rateLimiter;
    private final SchoolDashboardService dashboardService;
    private final FeeService feeService;
    private final AttendanceService attendanceService;
    private final ExamService examService;
    private final TimetableService timetableService;
    private final SupportTicketService ticketService;
    private final NoticeService noticeService;
    private final EventService eventService;
    private final AssignmentService assignmentService;
    private final LibraryService libraryService;
    private final CatalogService catalogService;
    private final QuestionPaperService questionPaperService;
    private final SupportTicketRepository ticketRepository;
    private final StudentEnrollmentRepository enrollmentRepository;
    private final AttendanceRecordRepository attendanceRepository;
    private final ExamMarkRepository examMarkRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    public AiAssistantService(
            GeminiClient geminiClient,
            AiRateLimiter rateLimiter,
            SchoolDashboardService dashboardService,
            FeeService feeService,
            AttendanceService attendanceService,
            ExamService examService,
            TimetableService timetableService,
            SupportTicketService ticketService,
            NoticeService noticeService,
            EventService eventService,
            AssignmentService assignmentService,
            LibraryService libraryService,
            CatalogService catalogService,
            QuestionPaperService questionPaperService,
            SupportTicketRepository ticketRepository,
            StudentEnrollmentRepository enrollmentRepository,
            AttendanceRecordRepository attendanceRepository,
            ExamMarkRepository examMarkRepository,
            UserRepository userRepository,
            AuditService auditService) {
        this.geminiClient = geminiClient;
        this.rateLimiter = rateLimiter;
        this.dashboardService = dashboardService;
        this.feeService = feeService;
        this.attendanceService = attendanceService;
        this.examService = examService;
        this.timetableService = timetableService;
        this.ticketService = ticketService;
        this.noticeService = noticeService;
        this.eventService = eventService;
        this.assignmentService = assignmentService;
        this.libraryService = libraryService;
        this.catalogService = catalogService;
        this.questionPaperService = questionPaperService;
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

    @Transactional(readOnly = true)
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

        List<Map<String, Object>> declarations = buildToolDeclarations(actor);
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
                toolCallCount++;
                Object result = executeTool(fnName, actor);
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
                "Asked AI assistant (" + toolCallCount + " live tools)");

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

    private List<Map<String, Object>> buildToolDeclarations(TenantContext.ActorPrincipal actor) {
        List<Map<String, Object>> tools = new ArrayList<>();
        tools.add(fnDecl("get_school_overview_kpis",
                "Gets live summary KPIs for the current user including pending/overdue fee count, active/overdue library loans, pending leave count, upcoming calendar events count, and attendance percentage."));
        tools.add(fnDecl("get_notices",
                "Gets school notice board announcements visible to the current user."));
        tools.add(fnDecl("get_calendar_events",
                "Gets upcoming and past school academic calendar holidays, exams, PTMs, and events."));
        tools.add(fnDecl("get_library_catalog",
                "Gets all books in the school library catalog including title, author, ISBN, and available copies."));
        tools.add(fnDecl("get_subjects_and_fee_heads",
                "Gets the school catalog of academic subjects and standard INR fee templates."));
        tools.add(fnDecl("get_open_tickets",
                "Gets the support/helpdesk tickets visible to the current user."));

        if (actor != null) {
            boolean isAcademic = actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("PRINCIPAL")
                    || actor.hasRole("TEACHER") || actor.hasRole("PARENT") || actor.hasRole("STUDENT");
            boolean isFinance = actor.hasRole("ACCOUNTANT") || actor.hasRole("SCHOOL_ADMIN")
                    || actor.hasRole("PRINCIPAL") || actor.hasRole("PARENT") || actor.hasRole("STUDENT");

            if (isFinance) {
                tools.add(fnDecl("get_fee_ledger",
                        "Gets fee bills (amountMinor in paise, divide by 100 for INR rupees, due dates, PAID/PENDING status) visible to the user."));
            }
            if (isAcademic) {
                tools.add(fnDecl("get_report_cards",
                        "Gets examination marks, percentages, and CBSE grades (A1-E) visible to the user."));
                tools.add(fnDecl("get_timetable",
                        "Gets weekly class timetable periods visible to the user."));
                tools.add(fnDecl("get_homework_assignments",
                        "Gets class homework and assignments visible to the user."));
                tools.add(fnDecl("get_question_papers",
                        "Gets question papers and interactive practice quizzes visible to the user."));
            }
            if (actor.hasRole("PARENT") || actor.hasRole("STUDENT")) {
                tools.add(fnDecl("get_attendance_summary",
                        "Gets the student's or child's attendance rate percentage and recent daily attendance records."));
            }
        }
        return tools;
    }

    private static Map<String, Object> fnDecl(String name, String description) {
        Map<String, Object> decl = new LinkedHashMap<>();
        decl.put("name", name);
        decl.put("description", description);
        decl.put("parameters", Map.of("type", "OBJECT", "properties", Map.of()));
        return decl;
    }

    private Object executeTool(String fnName, TenantContext.ActorPrincipal actor) {
        return switch (fnName) {
            case "get_school_overview_kpis" -> dashboardService.summarize();
            case "get_notices" -> noticeService.listNotices().stream().limit(20).toList();
            case "get_calendar_events" -> eventService.listEvents().stream().limit(25).toList();
            case "get_library_catalog" -> libraryService.listOverview().books().stream().limit(40).toList();
            case "get_subjects_and_fee_heads" -> {
                var cat = catalogService.getOverview();
                yield Map.of(
                        "subjects", cat.subjects(),
                        "feeTemplates", cat.feeTemplates().stream()
                                .map(f -> Map.of("title", f.title(), "amountInr", f.amountMinor() / 100.0))
                                .toList()
                );
            }
            case "get_homework_assignments" -> assignmentService.listAssignments(null).assignments().stream().limit(25).toList();
            case "get_question_papers" -> questionPaperService.listOverview(null).papers().stream().limit(20).toList();
            case "get_fee_ledger" -> {
                var ov = feeService.listOverview();
                yield Map.of(
                        "totalBilledInr", ov.totalBilledMinor() / 100.0,
                        "collectedInr", ov.collectedMinor() / 100.0,
                        "pendingInr", ov.pendingMinor() / 100.0,
                        "bills", ov.bills().stream().limit(15).toList()
                );
            }
            case "get_attendance_summary" -> (actor != null && (actor.hasRole("PARENT") || actor.hasRole("STUDENT")))
                    ? attendanceService.getMyAttendance()
                    : Map.of("note", "Attendance summary tool applies to parent/student views.");
            case "get_report_cards" -> {
                var rc = examService.getReportCards(null, null);
                yield Map.of("summaries", rc.studentSummaries(), "items", rc.items().stream().limit(25).toList());
            }
            case "get_timetable" -> timetableService.getTimetable(null);
            case "get_open_tickets" -> ticketService.listTickets().stream().limit(10).toList();
            default -> Map.of("error", "Unknown tool: " + fnName);
        };
    }
}
