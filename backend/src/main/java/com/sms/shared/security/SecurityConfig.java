package com.sms.shared.security;

import com.sms.platform.TenantLookupService;
import com.sms.shared.tenant.TenantContext;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.util.StringUtils;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    @Value("${spring.security.oauth2.resourceserver.jwt.jwk-set-uri}")
    private String jwkSetUri;

    @Value("${sms.cors.allowed-origins:http://localhost:5173}")
    private List<String> allowedOrigins;

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            TenantLookupService tenantLookupService,
            JdbcTemplate jdbcTemplate) throws Exception {

        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/actuator/health/**", "/actuator/info").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/auth/login").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/tenants/resolve").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/webhooks/**").permitAll()
                        .anyRequest().authenticated()
                )
                .oauth2ResourceServer(oauth2 -> oauth2.jwt(jwt -> jwt.decoder(jwtDecoder())))
                .addFilterAfter(new TenantContextFilter(tenantLookupService, jdbcTemplate),
                        BearerTokenAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public JwtDecoder jwtDecoder() {
        return NimbusJwtDecoder.withJwkSetUri(jwkSetUri).build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(allowedOrigins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    /**
     * Resolves TenantContext and ActorPrincipal after JWT authentication and binds them
     * into Java 25 ScopedValues for the remainder of the request.
     */
    static class TenantContextFilter extends OncePerRequestFilter {

        private final TenantLookupService tenantLookupService;
        private final JdbcTemplate jdbcTemplate;

        TenantContextFilter(TenantLookupService tenantLookupService, JdbcTemplate jdbcTemplate) {
            this.tenantLookupService = tenantLookupService;
            this.jdbcTemplate = jdbcTemplate;
        }

        @Override
        protected void doFilterInternal(
                HttpServletRequest request,
                HttpServletResponse response,
                FilterChain filterChain) throws ServletException, IOException {

            var authentication = SecurityContextHolder.getContext().getAuthentication();
            if (!(authentication instanceof JwtAuthenticationToken jwtAuth)) {
                filterChain.doFilter(request, response);
                return;
            }

            Jwt jwt = jwtAuth.getToken();
            UUID tenantId = resolveTenantId(request, jwt);
            if (tenantId == null) {
                response.sendError(HttpServletResponse.SC_FORBIDDEN, "Missing or invalid tenant context");
                return;
            }

            String headerTenantSlug = request.getHeader("X-Tenant-Slug");
            if (StringUtils.hasText(headerTenantSlug)) {
                UUID slugTenantId = tenantLookupService.findActiveTenantIdBySlug(headerTenantSlug);
                if (slugTenantId == null || !slugTenantId.equals(tenantId)) {
                    response.sendError(HttpServletResponse.SC_FORBIDDEN, "Tenant header mismatch");
                    return;
                }
            }

            TenantContext.ActorPrincipal actor = loadActorUnderTenant(tenantId, jwt);
            if (actor == null) {
                response.sendError(HttpServletResponse.SC_FORBIDDEN, "User is not provisioned in this tenant");
                return;
            }

            Set<GrantedAuthority> authorities = new HashSet<>(jwtAuth.getAuthorities());
            actor.roles().forEach(r -> authorities.add(new SimpleGrantedAuthority("ROLE_" + r)));
            actor.permissions().forEach(p -> authorities.add(new SimpleGrantedAuthority(p)));

            AbstractAuthenticationToken enriched = new JwtAuthenticationToken(jwt, authorities, actor.email());
            SecurityContextHolder.getContext().setAuthentication(enriched);

            MDC.put("tenantId", tenantId.toString());
            MDC.put("userId", actor.userId().toString());
            try {
                ScopedValue.where(TenantContext.TENANT_ID, tenantId)
                        .where(TenantContext.ACTOR, actor)
                        .call(() -> {
                            filterChain.doFilter(request, response);
                            return null;
                        });
            } catch (ServletException | IOException | RuntimeException e) {
                throw e;
            } catch (Throwable t) {
                throw new ServletException(t);
            } finally {
                MDC.remove("tenantId");
                MDC.remove("userId");
            }
        }

        private UUID resolveTenantId(HttpServletRequest request, Jwt jwt) {
            String claimTenant = jwt.getClaimAsString("custom:tenant_id");
            if (StringUtils.hasText(claimTenant)) {
                return UUID.fromString(claimTenant);
            }
            String slug = request.getHeader("X-Tenant-Slug");
            if (StringUtils.hasText(slug)) {
                return tenantLookupService.findActiveTenantIdBySlug(slug);
            }
            return null;
        }

        private TenantContext.ActorPrincipal loadActorUnderTenant(UUID tenantId, Jwt jwt) {
            try {
                return ScopedValue.where(TenantContext.TENANT_ID, tenantId).call(() -> {
                    String sub = jwt.getSubject();
                    String email = jwt.getClaimAsString("email");
                    if (!StringUtils.hasText(email)) {
                        email = jwt.getClaimAsString("cognito:username");
                    }

                    List<UserRow> users = jdbcTemplate.query(
                            "SELECT id, email, full_name, status FROM users WHERE cognito_sub = ? OR email = ? LIMIT 1",
                            (rs, rowNum) -> new UserRow(
                                    UUID.fromString(rs.getString("id")),
                                    rs.getString("email"),
                                    rs.getString("full_name"),
                                    rs.getString("status")
                            ),
                            sub, email
                    );
                    if (users.isEmpty() || !"ACTIVE".equals(users.getFirst().status())) {
                        return null;
                    }
                    UserRow user = users.getFirst();

                    // Bind actual Cognito sub UUID on first login
                    if (StringUtils.hasText(sub)) {
                        jdbcTemplate.update(
                                "UPDATE users SET cognito_sub = ? WHERE id = ? AND cognito_sub <> ?",
                                sub, user.id(), sub
                        );
                    }

                    List<String> roles = jdbcTemplate.queryForList(
                            """
                            SELECT DISTINCT r.code
                            FROM user_role_assignments ura
                            JOIN roles r ON r.id = ura.role_id
                            WHERE ura.user_id = ?
                            """,
                            String.class, user.id()
                    );

                    List<String> perms = jdbcTemplate.queryForList(
                            """
                            SELECT DISTINCT rp.permission_code
                            FROM user_role_assignments ura
                            JOIN role_permissions rp ON rp.role_id = ura.role_id
                            WHERE ura.user_id = ?
                            """,
                            String.class, user.id()
                    );

                    return new TenantContext.ActorPrincipal(
                            user.id(), tenantId, user.email(), user.fullName(),
                            Set.copyOf(roles), Set.copyOf(perms)
                    );
                });
            } catch (Throwable t) {
                throw new IllegalStateException("Failed to load tenant actor", t);
            }
        }

        private record UserRow(UUID id, String email, String fullName, String status) {}
    }
}
