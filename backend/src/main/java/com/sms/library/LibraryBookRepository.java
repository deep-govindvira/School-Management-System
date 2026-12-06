package com.sms.library;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface LibraryBookRepository extends JpaRepository<LibraryBook, UUID> {
    List<LibraryBook> findAllByOrderByTitleAsc();
    boolean existsByIsbnIgnoreCase(String isbn);
}
