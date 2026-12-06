package com.sms.library;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/school/library")
public class LibraryController {

    private final LibraryService libraryService;

    public LibraryController(LibraryService libraryService) {
        this.libraryService = libraryService;
    }

    @GetMapping
    @PreAuthorize("!hasRole('SUPER_ADMIN')")
    public LibraryOverview overview() {
        return libraryService.listOverview();
    }

    @PostMapping("/books")
    @PreAuthorize("hasAnyRole('LIBRARIAN', 'SCHOOL_ADMIN', 'PRINCIPAL')")
    public BookSummary addBook(@Valid @RequestBody AddBookRequest req) {
        return libraryService.addBook(req);
    }

    @PutMapping("/books/{bookId}")
    @PreAuthorize("hasAnyRole('LIBRARIAN', 'SCHOOL_ADMIN', 'PRINCIPAL')")
    public BookSummary updateBook(@PathVariable UUID bookId, @Valid @RequestBody UpdateBookRequest req) {
        return libraryService.updateBook(bookId, req);
    }

    @DeleteMapping("/books/{bookId}")
    @PreAuthorize("hasAnyRole('LIBRARIAN', 'SCHOOL_ADMIN', 'PRINCIPAL')")
    public ResponseEntity<Void> deleteBook(@PathVariable UUID bookId) {
        libraryService.deleteBook(bookId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/loans")
    @PreAuthorize("hasAnyRole('LIBRARIAN', 'SCHOOL_ADMIN', 'PRINCIPAL')")
    public LoanSummary issueLoan(@Valid @RequestBody IssueLoanRequest req) {
        return libraryService.issueLoan(req);
    }

    @PutMapping("/loans/{loanId}/return")
    @PreAuthorize("hasAnyRole('LIBRARIAN', 'SCHOOL_ADMIN', 'PRINCIPAL')")
    public LoanSummary returnLoan(@PathVariable UUID loanId) {
        return libraryService.returnLoan(loanId);
    }

    public record AddBookRequest(
            @NotBlank String isbn,
            @NotBlank String title,
            @NotBlank String author,
            @Min(1) int totalCopies
    ) {}

    public record UpdateBookRequest(
            @NotBlank String title,
            @NotBlank String author,
            @Min(1) int totalCopies
    ) {}

    public record IssueLoanRequest(
            @NotNull UUID bookId,
            @NotNull UUID borrowerUserId,
            LocalDate dueDate
    ) {}

    public record BookSummary(
            UUID id,
            String isbn,
            String title,
            String author,
            int totalCopies,
            int availableCopies
    ) {}

    public record LoanSummary(
            UUID id,
            UUID bookId,
            String bookTitle,
            String bookIsbn,
            UUID borrowerUserId,
            String borrowerName,
            String borrowerEmail,
            LocalDate issuedAt,
            LocalDate dueDate,
            LocalDate returnedAt,
            String status
    ) {}

    public record BorrowerOption(UUID id, String fullName, String email) {}

    public record LibraryOverview(
            List<BookSummary> books,
            List<LoanSummary> loans,
            List<BorrowerOption> borrowers
    ) {}
}
