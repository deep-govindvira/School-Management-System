package com.sms.library;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface LibraryLoanRepository extends JpaRepository<LibraryLoan, UUID> {
    List<LibraryLoan> findAllByOrderByIssuedAtDesc();
    List<LibraryLoan> findByBorrowerUserIdOrderByIssuedAtDesc(UUID borrowerUserId);
    boolean existsByBookIdAndStatus(UUID bookId, String status);
    long countByBookIdAndStatus(UUID bookId, String status);
}
