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
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17-alpine")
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
                "librarian@nalanda.edu.in",
                "parent@nalanda.edu.in",
                "principal@nalanda.edu.in",
                "student@nalanda.edu.in",
                "teacher@nalanda.edu.in"
        );

        List<String> takshashilaUsers = ScopedValue.where(TenantContext.TENANT_ID, TAKSHASHILA_ID)
                .call(() -> jdbcTemplate.queryForList("SELECT email FROM users ORDER BY email", String.class));
        assertThat(takshashilaUsers).containsExactly(
                "admin@takshashila.edu.in",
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
}
