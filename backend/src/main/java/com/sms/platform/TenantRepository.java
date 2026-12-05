package com.sms.platform;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TenantRepository extends JpaRepository<Tenant, UUID> {
    Optional<Tenant> findBySlug(String slug);
    Optional<Tenant> findBySlugAndStatus(String slug, String status);
    List<Tenant> findBySlugNotOrderByCreatedAtDesc(String excludedSlug);
    long countBySlugNot(String excludedSlug);
}
