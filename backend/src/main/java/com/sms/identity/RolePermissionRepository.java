package com.sms.identity;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.UUID;

public interface RolePermissionRepository extends JpaRepository<RolePermission, RolePermission.RolePermissionId> {
    @Query("SELECT DISTINCT rp.permissionCode FROM UserRoleAssignment ura JOIN RolePermission rp ON rp.roleId = ura.roleId WHERE ura.userId = :userId")
    List<String> findPermissionCodesByUserId(UUID userId);
}
