package com.sms.identity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import java.io.Serializable;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "role_permissions")
@IdClass(RolePermission.RolePermissionId.class)
public class RolePermission {

    @Id
    @Column(name = "role_id", nullable = false)
    private UUID roleId;

    @Id
    @Column(name = "permission_code", nullable = false, length = 100)
    private String permissionCode;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    public RolePermission() {}

    public RolePermission(UUID roleId, String permissionCode, UUID tenantId) {
        this.roleId = roleId;
        this.permissionCode = permissionCode;
        this.tenantId = tenantId;
    }

    public UUID getRoleId() { return roleId; }
    public void setRoleId(UUID roleId) { this.roleId = roleId; }
    public String getPermissionCode() { return permissionCode; }
    public void setPermissionCode(String permissionCode) { this.permissionCode = permissionCode; }
    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }

    public static class RolePermissionId implements Serializable {
        private UUID roleId;
        private String permissionCode;

        public RolePermissionId() {}
        public RolePermissionId(UUID roleId, String permissionCode) {
            this.roleId = roleId;
            this.permissionCode = permissionCode;
        }

        @Override
        public boolean equals(Object o) {
            if (this == o) return true;
            if (!(o instanceof RolePermissionId that)) return false;
            return Objects.equals(roleId, that.roleId) && Objects.equals(permissionCode, that.permissionCode);
        }

        @Override
        public int hashCode() {
            return Objects.hash(roleId, permissionCode);
        }
    }
}
