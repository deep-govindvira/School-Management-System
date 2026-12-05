package com.sms.shared.tenant;

import org.springframework.beans.BeansException;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.jdbc.datasource.DelegatingDataSource;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.lang.reflect.Proxy;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.UUID;

/**
 * Wraps the pooled DataSource so every borrowed Connection sets or resets
 * PostgreSQL's session setting `app.current_tenant_id` for Row-Level Security (RLS).
 */
@Component
public class TenantAwareDataSourcePostProcessor implements BeanPostProcessor {

    @Override
    public Object postProcessAfterInitialization(Object bean, String beanName) throws BeansException {
        if (bean instanceof DataSource dataSource && !(bean instanceof TenantAwareDataSource)) {
            return new TenantAwareDataSource(dataSource);
        }
        return bean;
    }

    static final class TenantAwareDataSource extends DelegatingDataSource {

        TenantAwareDataSource(DataSource targetDataSource) {
            super(targetDataSource);
        }

        @Override
        public Connection getConnection() throws SQLException {
            return wrapWithTenantReset(super.getConnection());
        }

        @Override
        public Connection getConnection(String username, String password) throws SQLException {
            return wrapWithTenantReset(super.getConnection(username, password));
        }

        private Connection wrapWithTenantReset(Connection connection) throws SQLException {
            UUID tenantId = TenantContext.currentTenantIdOrNull();
            applyTenantSetting(connection, tenantId);

            return (Connection) Proxy.newProxyInstance(
                    Connection.class.getClassLoader(),
                    new Class<?>[]{Connection.class},
                    (proxy, method, args) -> {
                        if ("close".equals(method.getName())) {
                            try {
                                resetTenantSetting(connection);
                            } finally {
                                connection.close();
                            }
                            return null;
                        }
                        return method.invoke(connection, args);
                    }
            );
        }

        private static void applyTenantSetting(Connection connection, UUID tenantId) throws SQLException {
            if (tenantId == null) {
                resetTenantSetting(connection);
                return;
            }
            try (PreparedStatement ps = connection.prepareStatement(
                    "SELECT set_config('app.current_tenant_id', ?, false)")) {
                ps.setString(1, tenantId.toString());
                ps.execute();
            }
        }

        private static void resetTenantSetting(Connection connection) throws SQLException {
            if (!connection.isClosed()) {
                try (Statement st = connection.createStatement()) {
                    st.execute("RESET app.current_tenant_id");
                }
            }
        }
    }
}
