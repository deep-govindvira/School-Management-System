package com.sms.platform;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TenantRepository extends JpaRepository<Tenant, UUID> {
    Optional<Tenant> findBySlug(String slug);
    Optional<Tenant> findBySlugAndStatus(String slug, String status);
    boolean existsBySlug(String slug);
    List<Tenant> findBySlugNotOrderByCreatedAtDesc(String excludedSlug);
    List<Tenant> findByStatusOrderByNameAsc(String status);
}
