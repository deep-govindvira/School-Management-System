package com.sms.library;

import com.sms.platform.TenantLookupService;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/library")
public class LibraryController {

    private final JdbcTemplate jdbcTemplate;
    private final TenantLookupService tenantLookupService;

    public LibraryController(JdbcTemplate jdbcTemplate, TenantLookupService tenantLookupService) {
        this.jdbcTemplate = jdbcTemplate;
        this.tenantLookupService = tenantLookupService;
    }

    @GetMapping("/books")
    @PreAuthorize("hasAuthority('LIBRARY_READ')")
    public List<BookDto> listBooks() {
        return jdbcTemplate.query(
                "SELECT id, isbn, title, author, total_copies, available_copies FROM library_books ORDER BY title",
                (rs, rowNum) -> new BookDto(
                        UUID.fromString(rs.getString("id")),
                        rs.getString("isbn"),
                        rs.getString("title"),
                        rs.getString("author"),
                        rs.getInt("total_copies"),
                        rs.getInt("available_copies")
                )
        );
    }

    @PostMapping("/books")
    @PreAuthorize("hasAuthority('LIBRARY_MANAGE')")
    @Transactional
    public BookDto addBook(@Valid @RequestBody CreateBookRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO library_books (id, tenant_id, isbn, title, author, total_copies, available_copies)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                id, tenantId, req.isbn(), req.title(), req.author(), req.totalCopies(), req.totalCopies()
        );
        tenantLookupService.recordAudit("BOOK_ADDED", "library_book", id.toString(), "{\"isbn\":\"" + req.isbn() + "\"}");
        return new BookDto(id, req.isbn(), req.title(), req.author(), req.totalCopies(), req.totalCopies());
    }

    @GetMapping("/loans")
    @PreAuthorize("hasAuthority('LIBRARY_READ')")
    public List<LoanDto> listLoans() {
        var actor = TenantContext.currentActorOrNull();
        boolean studentOnly = actor != null && actor.hasRole("STUDENT")
                && !actor.hasRole("PRINCIPAL") && !actor.hasRole("SCHOOL_ADMIN") && !actor.hasRole("LIBRARIAN");

        String sql = studentOnly
                ? """
                  SELECT l.id, l.book_id, b.title AS book_title, l.student_id,
                         s.first_name || ' ' || s.last_name AS student_name,
                         l.issued_at, l.due_date, l.returned_at, l.status, l.fine_minor, l.fine_paid
                  FROM library_loans l
                  JOIN library_books b ON b.id = l.book_id
                  JOIN students s ON s.id = l.student_id
                  WHERE s.user_id = ?
                  ORDER BY l.issued_at DESC
                  """
                : """
                  SELECT l.id, l.book_id, b.title AS book_title, l.student_id,
                         s.first_name || ' ' || s.last_name AS student_name,
                         l.issued_at, l.due_date, l.returned_at, l.status, l.fine_minor, l.fine_paid
                  FROM library_loans l
                  JOIN library_books b ON b.id = l.book_id
                  JOIN students s ON s.id = l.student_id
                  ORDER BY l.issued_at DESC
                  """;

        return studentOnly
                ? jdbcTemplate.query(sql, this::mapLoan, actor.userId())
                : jdbcTemplate.query(sql, this::mapLoan);
    }

    @PostMapping("/loans")
    @PreAuthorize("hasAuthority('LIBRARY_MANAGE')")
    @Transactional
    public LoanDto issueBook(@Valid @RequestBody IssueBookRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        int updated = jdbcTemplate.update(
                "UPDATE library_books SET available_copies = available_copies - 1 WHERE id = ? AND available_copies > 0",
                req.bookId()
        );
        if (updated == 0) {
            throw new DomainConflictException("Book is not available for loan");
        }
        UUID loanId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO library_loans (id, tenant_id, book_id, student_id, issued_at, due_date, status)
                VALUES (?, ?, ?, ?, CURRENT_DATE, ?, 'ISSUED')
                """,
                loanId, tenantId, req.bookId(), req.studentId(), req.dueDate()
        );
        tenantLookupService.recordAudit("BOOK_ISSUED", "library_loan", loanId.toString(), "{\"bookId\":\"" + req.bookId() + "\"}");
        return listLoans().stream().filter(l -> l.id().equals(loanId)).findFirst().orElseThrow();
    }

    @PostMapping("/loans/{loanId}/return")
    @PreAuthorize("hasAuthority('LIBRARY_MANAGE')")
    @Transactional
    public LoanDto returnBook(@PathVariable UUID loanId) {
        var rows = jdbcTemplate.queryForList(
                "SELECT book_id, due_date FROM library_loans WHERE id = ? AND status = 'ISSUED'",
                loanId
        );
        if (rows.isEmpty()) {
            throw new DomainNotFoundException("Active loan not found");
        }
        UUID bookId = UUID.fromString(String.valueOf(rows.getFirst().get("book_id")));
        LocalDate dueDate = ((java.sql.Date) rows.getFirst().get("due_date")).toLocalDate();
        long overdueDays = Math.max(0, java.time.temporal.ChronoUnit.DAYS.between(dueDate, LocalDate.now()));
        long fineMinor = overdueDays * 100L;

        jdbcTemplate.update(
                """
                UPDATE library_loans
                SET status = 'RETURNED', returned_at = CURRENT_DATE,
                    fine_minor = GREATEST(fine_minor, ?),
                    fine_paid = CASE WHEN GREATEST(fine_minor, ?) = 0 THEN TRUE ELSE fine_paid END
                WHERE id = ?
                """,
                fineMinor, fineMinor, loanId
        );
        jdbcTemplate.update(
                "UPDATE library_books SET available_copies = available_copies + 1 WHERE id = ?",
                bookId
        );
        tenantLookupService.recordAudit("BOOK_RETURNED", "library_loan", loanId.toString(),
                "{\"fineMinor\":" + fineMinor + "}");
        return listLoans().stream().filter(l -> l.id().equals(loanId)).findFirst().orElseThrow();
    }

    @PostMapping("/loans/{loanId}/assess-fine")
    @PreAuthorize("hasAuthority('LIBRARY_MANAGE')")
    @Transactional
    public LoanDto assessFine(@PathVariable UUID loanId, @Valid @RequestBody AssessFineRequest req) {
        int updated = jdbcTemplate.update(
                "UPDATE library_loans SET fine_minor = ?, fine_paid = FALSE WHERE id = ?",
                req.fineMinor(), loanId
        );
        if (updated == 0) {
            throw new DomainNotFoundException("Loan not found");
        }
        tenantLookupService.recordAudit("LIBRARY_FINE_ASSESSED", "library_loan", loanId.toString(),
                "{\"fineMinor\":" + req.fineMinor() + "}");
        return listLoans().stream().filter(l -> l.id().equals(loanId)).findFirst().orElseThrow();
    }

    @PostMapping("/loans/{loanId}/pay-fine")
    @PreAuthorize("hasAuthority('LIBRARY_MANAGE')")
    @Transactional
    public LoanDto payFine(@PathVariable UUID loanId) {
        int updated = jdbcTemplate.update(
                "UPDATE library_loans SET fine_paid = TRUE WHERE id = ?",
                loanId
        );
        if (updated == 0) {
            throw new DomainNotFoundException("Loan not found");
        }
        tenantLookupService.recordAudit("LIBRARY_FINE_PAID", "library_loan", loanId.toString(), "{}");
        return listLoans().stream().filter(l -> l.id().equals(loanId)).findFirst().orElseThrow();
    }

    private LoanDto mapLoan(java.sql.ResultSet rs, int rowNum) throws java.sql.SQLException {
        return new LoanDto(
                UUID.fromString(rs.getString("id")),
                UUID.fromString(rs.getString("book_id")),
                rs.getString("book_title"),
                UUID.fromString(rs.getString("student_id")),
                rs.getString("student_name"),
                rs.getObject("issued_at", LocalDate.class),
                rs.getObject("due_date", LocalDate.class),
                rs.getObject("returned_at", LocalDate.class),
                rs.getString("status"),
                rs.getLong("fine_minor"),
                rs.getBoolean("fine_paid")
        );
    }

    public record BookDto(UUID id, String isbn, String title, String author, int totalCopies, int availableCopies) {}
    public record CreateBookRequest(@NotBlank String isbn, @NotBlank String title, @NotBlank String author, @Min(1) int totalCopies) {}
    public record LoanDto(UUID id, UUID bookId, String bookTitle, UUID studentId, String studentName,
                          LocalDate issuedAt, LocalDate dueDate, LocalDate returnedAt, String status,
                          long fineMinor, boolean finePaid) {}
    public record IssueBookRequest(@NotNull UUID bookId, @NotNull UUID studentId, @NotNull LocalDate dueDate) {}
    public record AssessFineRequest(@Min(1) long fineMinor) {}
}
