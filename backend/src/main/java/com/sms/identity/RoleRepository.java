package com.sms.identity;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RoleRepository extends JpaRepository<Role, UUID> {
    Optional<Role> findByCode(String code);

    List<Role> findAllByOrderByNameAsc();

    @Query("SELECT DISTINCT r.code FROM UserRoleAssignment ura JOIN Role r ON r.id = ura.roleId WHERE ura.userId = :userId")
    List<String> findRoleCodesByUserId(UUID userId);
}
