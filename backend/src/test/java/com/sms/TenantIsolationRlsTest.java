package com.sms;

import com.sms.shared.tenant.TenantContext;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest(properties = {
        "sms.aws.endpoint=http://localhost:4566"
})
@Testcontainers(disabledWithoutDocker = true)
class TenantIsolationRlsTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>(
            DockerImageName.parse("pgvector/pgvector:pg17").asCompatibleSubstituteFor("postgres"))
            .withDatabaseName("sms_db")
            .withUsername("sms_migrator")
            .withPassword("sms_local_password");

    @DynamicPropertySource
    static void configureProps(DynamicPropertyRegistry registry) {
        registry.add("spring.flyway.url", postgres::getJdbcUrl);
        registry.add("spring.flyway.user", postgres::getUsername);
        registry.add("spring.flyway.password", postgres::getPassword);
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", () -> "sms_app");
        registry.add("spring.datasource.password", () -> "sms_app_password");
    }

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private static final UUID NALANDA_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final UUID TAKSHASHILA_ID = UUID.fromString("22222222-2222-2222-2222-222222222222");

    @Test
    void postgresqlRlsEnforcesStrictTenantIsolation() throws Throwable {
        List<String> nalandaUsers = ScopedValue.where(TenantContext.TENANT_ID, NALANDA_ID)
                .call(() -> jdbcTemplate.queryForList("SELECT email FROM users ORDER BY email", String.class));
        assertThat(nalandaUsers).containsExactly(
                "accountant@nalanda.edu.in",
                "admin@nalanda.edu.in",
                "ananya.iyer@nalanda.edu.in",
                "dev.kulkarni@nalanda.edu.in",
                "diya.patel@nalanda.edu.in",
                "isha.nair@nalanda.edu.in",
                "kabir.joshi@nalanda.edu.in",
                "librarian@nalanda.edu.in",
                "parent@nalanda.edu.in",
                "principal@nalanda.edu.in",
                "rohit.menon@nalanda.edu.in",
                "sana.khan@nalanda.edu.in",
                "student@nalanda.edu.in",
                "teacher@nalanda.edu.in"
        );

        List<String> takshashilaUsers = ScopedValue.where(TenantContext.TENANT_ID, TAKSHASHILA_ID)
                .call(() -> jdbcTemplate.queryForList("SELECT email FROM users ORDER BY email", String.class));
        assertThat(takshashilaUsers).containsExactly(
                "aditya.rao@takshashila.edu.in",
                "admin@takshashila.edu.in",
                "meera.kulkarni@takshashila.edu.in",
                "principal@takshashila.edu.in"
        );

        // Unbound context must return zero rows under NOBYPASSRLS
        List<String> unbound = jdbcTemplate.queryForList("SELECT email FROM users", String.class);
        assertThat(unbound).isEmpty();
    }

    @Test
    void schoolWithoutAdminIsRejectedByDatabaseConstraintTrigger() {
        UUID orphanTenantId = UUID.randomUUID();
        assertThatThrownBy(() -> jdbcTemplate.update(
                "INSERT INTO tenants (id, slug, name, status) VALUES (?, ?, ?, 'ACTIVE')",
                orphanTenantId, "orphan-school", "Orphan School"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void allV2ThroughV5SchoolModulesEnforceStrictRlsIsolation() throws Throwable {
        List<String> tenantScopedTables = List.of(
                "school_classes",
                "school_notices",
                "audit_logs",
                "student_enrollments",
                "class_timetable_slots",
                "attendance_records",
                "fee_bills",
                "library_books",
                "library_loans",
                "exam_marks",
                "class_assignments",
                "leave_requests",
                "school_events",
                "student_remarks",
                "school_subjects",
                "fee_templates",
                "support_tickets",
                "ai_knowledge_chunks",
                "question_papers",
                "question_paper_items",
                "question_paper_submissions",
                "question_paper_submission_answers"
        );

        for (String table : tenantScopedTables) {
            Integer nalandaCount = ScopedValue.where(TenantContext.TENANT_ID, NALANDA_ID)
                    .call(() -> jdbcTemplate.queryForObject("SELECT COUNT(*) FROM " + table, Integer.class));
            assertThat(nalandaCount)
                    .as("Nalanda seeded row count for %s", table)
                    .isGreaterThanOrEqualTo(1);

            Integer unboundCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM " + table, Integer.class);
            assertThat(unboundCount)
                    .as("Unbound context must return 0 rows for %s", table)
                    .isZero();
        }

        // Nalanda audit/events/marks must never appear when bound to Takshashila
        Integer takEvents = ScopedValue.where(TenantContext.TENANT_ID, TAKSHASHILA_ID)
                .call(() -> jdbcTemplate.queryForObject("SELECT COUNT(*) FROM school_events", Integer.class));
        assertThat(takEvents).isZero();

        Integer takMarks = ScopedValue.where(TenantContext.TENANT_ID, TAKSHASHILA_ID)
                .call(() -> jdbcTemplate.queryForObject("SELECT COUNT(*) FROM exam_marks", Integer.class));
        assertThat(takMarks).isZero();

        Integer takLeaves = ScopedValue.where(TenantContext.TENANT_ID, TAKSHASHILA_ID)
                .call(() -> jdbcTemplate.queryForObject("SELECT COUNT(*) FROM leave_requests", Integer.class));
        assertThat(takLeaves).isZero();
    }
}
