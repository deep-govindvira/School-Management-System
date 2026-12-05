package com.sms.academic;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SectionSubjectAllocationRepository extends JpaRepository<SectionSubjectAllocation, UUID> {
    List<SectionSubjectAllocation> findByTeacherId(UUID teacherId);
    boolean existsBySectionIdAndTeacherId(UUID sectionId, UUID teacherId);
    Optional<SectionSubjectAllocation> findByAcademicYearIdAndSectionIdAndSubjectId(UUID academicYearId, UUID sectionId, UUID subjectId);
}
