package com.sms;

import com.sms.shared.tenant.TenantContext;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(properties = {
        "sms.worker.enabled=false",
        "spring.cloud.aws.credentials.access-key=test",
        "spring.cloud.aws.credentials.secret-key=test",
        "spring.cloud.aws.endpoint=http://localhost:4566"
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

    private static final UUID GREENWOOD_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final UUID RIVERSIDE_ID = UUID.fromString("22222222-2222-2222-2222-222222222222");

    @Test
    void postgresqlRlsEnforcesStrictTenantIsolation() throws Throwable {
        List<String> greenwoodStudents = ScopedValue.where(TenantContext.TENANT_ID, GREENWOOD_ID)
                .call(() -> jdbcTemplate.queryForList("SELECT admission_no FROM students ORDER BY admission_no", String.class));
        assertThat(greenwoodStudents).containsExactly("GW-2026-001", "GW-2026-002");

        List<String> riversideStudents = ScopedValue.where(TenantContext.TENANT_ID, RIVERSIDE_ID)
                .call(() -> jdbcTemplate.queryForList("SELECT admission_no FROM students ORDER BY admission_no", String.class));
        assertThat(riversideStudents).containsExactly("RS-2026-001");

        // Unbound context must return zero rows under NOBYPASSRLS
        List<String> unbound = jdbcTemplate.queryForList("SELECT admission_no FROM students", String.class);
        assertThat(unbound).isEmpty();
    }
}
