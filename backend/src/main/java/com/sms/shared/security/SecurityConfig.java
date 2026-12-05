package com.sms.shared.security;

import com.sms.identity.IdentityService;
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
            IdentityService identityService) throws Exception {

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
                .addFilterAfter(new TenantContextFilter(tenantLookupService, identityService),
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

    static class TenantContextFilter extends OncePerRequestFilter {

        private final TenantLookupService tenantLookupService;
        private final IdentityService identityService;

        TenantContextFilter(TenantLookupService tenantLookupService, IdentityService identityService) {
            this.tenantLookupService = tenantLookupService;
            this.identityService = identityService;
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

            TenantContext.ActorPrincipal actor;
            try {
                actor = ScopedValue.where(TenantContext.TENANT_ID, tenantId)
                        .call(() -> identityService.loadActorForJwt(tenantId, jwt));
            } catch (Throwable t) {
                throw new ServletException("Failed to load tenant actor", t);
            }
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
    }
}
