package com.sms.catalog;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SchoolSubjectRepository extends JpaRepository<SchoolSubject, UUID> {
    List<SchoolSubject> findAllByOrderByNameAsc();
    boolean existsByNameIgnoreCase(String name);
}
