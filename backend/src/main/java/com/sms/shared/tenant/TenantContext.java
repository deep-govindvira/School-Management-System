package com.sms.shared.tenant;

import java.util.Set;
import java.util.UUID;

public final class TenantContext {

    public static final ScopedValue<UUID> TENANT_ID = ScopedValue.newInstance();
    public static final ScopedValue<ActorPrincipal> ACTOR = ScopedValue.newInstance();

    private TenantContext() {}

    public static UUID requireTenantId() {
        if (!TENANT_ID.isBound() || TENANT_ID.get() == null) {
            throw new IllegalStateException("TenantContext is not bound for the current execution scope");
        }
        return TENANT_ID.get();
    }

    public static UUID currentTenantIdOrNull() {
        return TENANT_ID.isBound() ? TENANT_ID.get() : null;
    }

    public static ActorPrincipal currentActorOrNull() {
        return ACTOR.isBound() ? ACTOR.get() : null;
    }

    public record ActorPrincipal(
            UUID userId,
            UUID tenantId,
            String email,
            String fullName,
            Set<String> roles,
            Set<String> permissions
    ) {
        public boolean hasPermission(String permission) {
            return permissions != null && permissions.contains(permission);
        }

        public boolean hasRole(String role) {
            return roles != null && roles.contains(role);
        }
    }
}
