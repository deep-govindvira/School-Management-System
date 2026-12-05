package com.sms.directory;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface GuardianRepository extends JpaRepository<Guardian, UUID> {
    Optional<Guardian> findByEmail(String email);
    Optional<Guardian> findByUserId(UUID userId);
    List<Guardian> findAllByOrderByFullNameAsc();
}
