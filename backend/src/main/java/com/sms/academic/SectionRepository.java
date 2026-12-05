package com.sms.academic;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SectionRepository extends JpaRepository<Section, UUID> {
    List<Section> findByHomeroomTeacherId(UUID homeroomTeacherId);
    boolean existsByIdAndHomeroomTeacherId(UUID id, UUID homeroomTeacherId);
}
