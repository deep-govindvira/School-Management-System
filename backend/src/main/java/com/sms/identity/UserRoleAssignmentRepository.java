package com.sms.identity;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.UUID;

public interface UserRoleAssignmentRepository extends JpaRepository<UserRoleAssignment, UUID> {
    List<UserRoleAssignment> findByUserIdIn(List<UUID> userIds);

    @Query("SELECT COUNT(DISTINCT ura.userId) FROM UserRoleAssignment ura JOIN Role r ON r.id = ura.roleId WHERE r.code = :roleCode")
    long countDistinctUsersByRoleCode(String roleCode);
}
