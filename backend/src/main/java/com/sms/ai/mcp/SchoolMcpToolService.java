package com.sms.ai.mcp;

import com.sms.assignments.AssignmentService;
import com.sms.attendance.AttendanceService;
import com.sms.catalog.CatalogService;
import com.sms.dashboard.SchoolDashboardService;
import com.sms.events.EventService;
import com.sms.exams.ExamService;
import com.sms.fees.FeeService;
import com.sms.library.LibraryService;
import com.sms.notices.NoticeService;
import com.sms.papers.QuestionPaperService;
import com.sms.shared.tenant.TenantContext;
import com.sms.tickets.SupportTicketService;
import com.sms.timetable.TimetableService;
import io.modelcontextprotocol.common.McpTransportContext;
import io.modelcontextprotocol.json.McpJsonMapper;
import io.modelcontextprotocol.server.McpStatelessServerFeatures;
import io.modelcontextprotocol.spec.McpSchema;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.stream.Collectors;

@Service
public class SchoolMcpToolService {

    private static final Logger log = LoggerFactory.getLogger(SchoolMcpToolService.class);

    public static final String CTX_TENANT_ID = "tenantId";
    public static final String CTX_ACTOR = "actor";

    private enum ToolAudience {
        ALL,
        ACADEMIC,
        FINANCE,
        STUDENT_OR_PARENT
    }

    private record RegisteredTool(
            McpSchema.Tool definition,
            ToolAudience audience,
            Supplier<Object> executor
    ) {
        boolean isAllowedFor(TenantContext.ActorPrincipal actor) {
            if (actor == null || actor.roles() == null || actor.roles().isEmpty() || actor.hasRole("SUPER_ADMIN")) {
                return false;
            }
            return switch (audience) {
                case ALL -> true;
                case ACADEMIC -> actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("PRINCIPAL")
                        || actor.hasRole("TEACHER") || actor.hasRole("PARENT") || actor.hasRole("STUDENT");
                case FINANCE -> actor.hasRole("ACCOUNTANT") || actor.hasRole("SCHOOL_ADMIN")
                        || actor.hasRole("PRINCIPAL") || actor.hasRole("PARENT") || actor.hasRole("STUDENT");
                case STUDENT_OR_PARENT -> actor.hasRole("PARENT") || actor.hasRole("STUDENT");
            };
        }
    }

    private final McpJsonMapper mcpJsonMapper;
    private final TransactionTemplate readOnlyTx;
    private final Map<String, RegisteredTool> registry;

    public SchoolMcpToolService(
            McpJsonMapper mcpJsonMapper,
            PlatformTransactionManager transactionManager,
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
            QuestionPaperService questionPaperService) {
        this.mcpJsonMapper = mcpJsonMapper;
        this.readOnlyTx = new TransactionTemplate(transactionManager);
        this.readOnlyTx.setReadOnly(true);

        List<RegisteredTool> definitions = List.of(
                tool("get_school_overview_kpis",
                        "Gets live summary KPIs for the current user including pending/overdue fee count, active/overdue library loans, pending leave count, upcoming calendar events count, and attendance percentage.",
                        ToolAudience.ALL,
                        dashboardService::summarize),
                tool("get_notices",
                        "Gets school notice board announcements visible to the current user.",
                        ToolAudience.ALL,
                        () -> noticeService.listNotices().stream().limit(20).toList()),
                tool("get_calendar_events",
                        "Gets upcoming and past school academic calendar holidays, exams, PTMs, and events.",
                        ToolAudience.ALL,
                        () -> eventService.listEvents().stream().limit(25).toList()),
                tool("get_library_catalog",
                        "Gets all books in the school library catalog including title, author, ISBN, and available copies.",
                        ToolAudience.ALL,
                        () -> libraryService.listOverview().books().stream().limit(40).toList()),
                tool("get_subjects_and_fee_heads",
                        "Gets the school catalog of academic subjects and standard INR fee templates.",
                        ToolAudience.ALL,
                        () -> {
                            var cat = catalogService.getOverview();
                            return Map.of(
                                    "subjects", cat.subjects(),
                                    "feeTemplates", cat.feeTemplates().stream()
                                            .map(f -> Map.of("title", f.title(), "amountInr", f.amountMinor() / 100.0))
                                            .toList()
                            );
                        }),
                tool("get_open_tickets",
                        "Gets the support/helpdesk tickets visible to the current user.",
                        ToolAudience.ALL,
                        () -> ticketService.listTickets().stream().limit(10).toList()),
                tool("get_fee_ledger",
                        "Gets fee bills (amountMinor in paise, divide by 100 for INR rupees, due dates, PAID/PENDING status) visible to the user.",
                        ToolAudience.FINANCE,
                        () -> {
                            var ov = feeService.listOverview();
                            return Map.of(
                                    "totalBilledInr", ov.totalBilledMinor() / 100.0,
                                    "collectedInr", ov.collectedMinor() / 100.0,
                                    "pendingInr", ov.pendingMinor() / 100.0,
                                    "bills", ov.bills().stream().limit(15).toList()
                            );
                        }),
                tool("get_report_cards",
                        "Gets examination marks, percentages, and CBSE grades (A1-E) visible to the user.",
                        ToolAudience.ACADEMIC,
                        () -> {
                            var rc = examService.getReportCards(null, null);
                            return Map.of(
                                    "summaries", rc.studentSummaries(),
                                    "items", rc.items().stream().limit(25).toList()
                            );
                        }),
                tool("get_timetable",
                        "Gets weekly class timetable periods visible to the user.",
                        ToolAudience.ACADEMIC,
                        () -> timetableService.getTimetable(null)),
                tool("get_homework_assignments",
                        "Gets class homework and assignments visible to the user.",
                        ToolAudience.ACADEMIC,
                        () -> assignmentService.listAssignments(null).assignments().stream().limit(25).toList()),
                tool("get_question_papers",
                        "Gets question papers and interactive practice quizzes visible to the user.",
                        ToolAudience.ACADEMIC,
                        () -> questionPaperService.listOverview(null).papers().stream().limit(20).toList()),
                tool("get_attendance_summary",
                        "Gets the student's or child's attendance rate percentage and recent daily attendance records.",
                        ToolAudience.STUDENT_OR_PARENT,
                        attendanceService::getMyAttendance)
        );

        this.registry = definitions.stream()
                .collect(Collectors.toUnmodifiableMap(t -> t.definition().name(), Function.identity()));
    }

    public List<McpStatelessServerFeatures.SyncToolSpecification> buildSpecifications() {
        return registry.values().stream()
                .map(reg -> McpStatelessServerFeatures.SyncToolSpecification.builder()
                        .tool(reg.definition())
                        .callHandler((ctx, req) -> executeInTenantScope(ctx, reg))
                        .build())
                .toList();
    }

    public boolean isToolVisible(McpTransportContext ctx, McpSchema.Tool tool) {
        if (ctx == null || tool == null) {
            return false;
        }
        RegisteredTool registered = registry.get(tool.name());
        TenantContext.ActorPrincipal actor = extractActor(ctx);
        return registered != null && registered.isAllowedFor(actor);
    }

    private McpSchema.CallToolResult executeInTenantScope(McpTransportContext ctx, RegisteredTool registered) {
        UUID tenantId = extractTenantId(ctx);
        TenantContext.ActorPrincipal actor = extractActor(ctx);
        if (tenantId == null || actor == null) {
            return errorResult("Missing authenticated tenant context for MCP tool call");
        }
        if (!registered.isAllowedFor(actor)) {
            return errorResult("Access denied for tool: " + registered.definition().name());
        }

        try {
            Object result = ScopedValue.where(TenantContext.TENANT_ID, tenantId)
                    .where(TenantContext.ACTOR, actor)
                    .call(() -> readOnlyTx.execute(status -> registered.executor().get()));
            String json = mcpJsonMapper.writeValueAsString(result != null ? result : Map.of());
            return McpSchema.CallToolResult.builder()
                    .addTextContent(json)
                    .isError(false)
                    .build();
        } catch (Throwable ex) {
            log.warn("MCP tool {} execution failed: {}", registered.definition().name(), ex.getMessage());
            return errorResult("Failed to execute tool " + registered.definition().name() + ": " + ex.getMessage());
        }
    }

    private McpSchema.CallToolResult errorResult(String message) {
        try {
            String json = mcpJsonMapper.writeValueAsString(Map.of("error", message));
            return McpSchema.CallToolResult.builder()
                    .addTextContent(json)
                    .isError(true)
                    .build();
        } catch (Exception ex) {
            return McpSchema.CallToolResult.builder()
                    .addTextContent("{\"error\":\"MCP tool error\"}")
                    .isError(true)
                    .build();
        }
    }

    private static UUID extractTenantId(McpTransportContext ctx) {
        Object raw = ctx != null ? ctx.get(CTX_TENANT_ID) : null;
        return raw instanceof UUID uuid ? uuid : null;
    }

    private static TenantContext.ActorPrincipal extractActor(McpTransportContext ctx) {
        Object raw = ctx != null ? ctx.get(CTX_ACTOR) : null;
        return raw instanceof TenantContext.ActorPrincipal actor ? actor : null;
    }

    private static RegisteredTool tool(
            String name,
            String description,
            ToolAudience audience,
            Supplier<Object> executor) {
        McpSchema.JsonSchema emptySchema = McpSchema.JsonSchema.builder()
                .type("object")
                .properties(Map.of())
                .build();
        McpSchema.Tool definition = McpSchema.Tool.builder()
                .name(name)
                .description(description)
                .inputSchema(emptySchema)
                .build();
        return new RegisteredTool(definition, audience, executor);
    }
}
