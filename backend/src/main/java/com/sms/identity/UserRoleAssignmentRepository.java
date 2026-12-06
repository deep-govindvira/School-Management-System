package com.sms.identity;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.UUID;

public interface UserRoleAssignmentRepository extends JpaRepository<UserRoleAssignment, UUID> {
    List<UserRoleAssignment> findByUserId(UUID userId);

    List<UserRoleAssignment> findByUserIdIn(List<UUID> userIds);

    void deleteByUserId(UUID userId);

    @Query("SELECT u FROM UserRoleAssignment ura JOIN Role r ON r.id = ura.roleId JOIN User u ON u.id = ura.userId WHERE r.code = :roleCode ORDER BY u.fullName ASC")
    List<User> findUsersByRoleCode(String roleCode);
}
