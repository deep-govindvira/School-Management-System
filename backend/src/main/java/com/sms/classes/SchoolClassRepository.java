package com.sms.classes;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SchoolClassRepository extends JpaRepository<SchoolClass, UUID> {
    List<SchoolClass> findAllByOrderByAcademicYearDescGradeNameAscSectionNameAsc();

    boolean existsByAcademicYearAndGradeNameIgnoreCaseAndSectionNameIgnoreCase(
            String academicYear, String gradeName, String sectionName);
}
