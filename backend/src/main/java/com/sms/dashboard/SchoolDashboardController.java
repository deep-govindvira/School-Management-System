package com.sms.dashboard;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/school/dashboard-summary")
public class SchoolDashboardController {

    private final SchoolDashboardService dashboardService;

    public SchoolDashboardController(SchoolDashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping
    @PreAuthorize("!hasRole('SUPER_ADMIN')")
    public DashboardSummary summary() {
        return dashboardService.summarize();
    }

    public record DashboardSummary(
            int unlinkedStudentsCount,
            int pendingFeeBillsCount,
            int overdueFeeBillsCount,
            long pendingFeeAmountMinor,
            int activeLibraryLoansCount,
            int overdueLibraryLoansCount,
            Double attendancePct,
            boolean lowAttendanceAlert,
            int upcomingAssignmentsCount,
            int pendingLeaveRequestsCount,
            int upcomingEventsCount
    ) {}
}
