package com.sms.directory;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StudentRepository extends JpaRepository<Student, UUID> {
    List<Student> findAllByOrderByFirstNameAscLastNameAsc();
    Optional<Student> findByUserId(UUID userId);
    long countByStatus(String status);
}
