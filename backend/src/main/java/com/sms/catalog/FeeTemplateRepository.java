package com.sms.catalog;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface FeeTemplateRepository extends JpaRepository<FeeTemplate, UUID> {
    List<FeeTemplate> findAllByOrderByTitleAsc();
    boolean existsByTitleIgnoreCase(String title);
}
