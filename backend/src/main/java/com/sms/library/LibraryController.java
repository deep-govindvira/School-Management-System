package com.sms.library;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/library")
public class LibraryController {

    private final LibraryService libraryService;

    public LibraryController(LibraryService libraryService) {
        this.libraryService = libraryService;
    }

    @GetMapping("/books")
    @PreAuthorize("hasAuthority('LIBRARY_READ')")
    public List<BookDto> listBooks() {
        return libraryService.listBooks();
    }

    @PostMapping("/books")
    @PreAuthorize("hasAuthority('LIBRARY_MANAGE')")
    public BookDto addBook(@Valid @RequestBody CreateBookRequest req) {
        return libraryService.addBook(req);
    }

    @GetMapping("/loans")
    @PreAuthorize("hasAuthority('LIBRARY_READ')")
    public List<LoanDto> listLoans() {
        return libraryService.listLoans();
    }

    @PostMapping("/loans")
    @PreAuthorize("hasAuthority('LIBRARY_MANAGE')")
    public LoanDto issueBook(@Valid @RequestBody IssueBookRequest req) {
        return libraryService.issueBook(req);
    }

    @PostMapping("/loans/{loanId}/return")
    @PreAuthorize("hasAuthority('LIBRARY_MANAGE')")
    public LoanDto returnBook(@PathVariable UUID loanId) {
        return libraryService.returnBook(loanId);
    }

    @PostMapping("/loans/{loanId}/assess-fine")
    @PreAuthorize("hasAuthority('LIBRARY_MANAGE')")
    public LoanDto assessFine(@PathVariable UUID loanId, @Valid @RequestBody AssessFineRequest req) {
        return libraryService.assessFine(loanId, req.fineMinor());
    }

    @PostMapping("/loans/{loanId}/pay-fine")
    @PreAuthorize("hasAuthority('LIBRARY_MANAGE')")
    public LoanDto payFine(@PathVariable UUID loanId) {
        return libraryService.payFine(loanId);
    }

    public record BookDto(UUID id, String isbn, String title, String author, int totalCopies, int availableCopies) {}
    public record CreateBookRequest(@NotBlank String isbn, @NotBlank String title, @NotBlank String author, @Min(1) int totalCopies) {}
    public record LoanDto(UUID id, UUID bookId, String bookTitle, UUID studentId, String studentName,
                          LocalDate issuedAt, LocalDate dueDate, LocalDate returnedAt, String status,
                          long fineMinor, boolean finePaid) {}
    public record IssueBookRequest(@NotNull UUID bookId, @NotNull UUID studentId, @NotNull LocalDate dueDate) {}
    public record AssessFineRequest(@Min(1) long fineMinor) {}
}
