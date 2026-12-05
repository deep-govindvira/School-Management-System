package com.sms.library;

import com.sms.directory.Student;
import com.sms.directory.StudentRepository;
import com.sms.platform.TenantLookupService;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class LibraryService {

    private static final Logger log = LoggerFactory.getLogger(LibraryService.class);

    private final LibraryBookRepository bookRepository;
    private final LibraryLoanRepository loanRepository;
    private final StudentRepository studentRepository;
    private final TenantLookupService tenantLookupService;

    public LibraryService(
            LibraryBookRepository bookRepository,
            LibraryLoanRepository loanRepository,
            StudentRepository studentRepository,
            TenantLookupService tenantLookupService) {
        this.bookRepository = bookRepository;
        this.loanRepository = loanRepository;
        this.studentRepository = studentRepository;
        this.tenantLookupService = tenantLookupService;
    }

    public List<LibraryController.BookDto> listBooks() {
        return bookRepository.findAllByOrderByTitleAsc().stream()
                .map(b -> new LibraryController.BookDto(
                        b.getId(), b.getIsbn(), b.getTitle(), b.getAuthor(), b.getTotalCopies(), b.getAvailableCopies()))
                .toList();
    }

    @Transactional
    public LibraryController.BookDto addBook(LibraryController.CreateBookRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        LibraryBook book = new LibraryBook();
        book.setId(UUID.randomUUID());
        book.setTenantId(tenantId);
        book.setIsbn(req.isbn());
        book.setTitle(req.title());
        book.setAuthor(req.author());
        book.setTotalCopies(req.totalCopies());
        book.setAvailableCopies(req.totalCopies());
        bookRepository.save(book);

        tenantLookupService.recordAudit("BOOK_ADDED", "library_book", book.getId().toString(), "{\"isbn\":\"" + req.isbn() + "\"}");
        log.info("Added library book isbn={} title={}", req.isbn(), req.title());
        return new LibraryController.BookDto(
                book.getId(), book.getIsbn(), book.getTitle(), book.getAuthor(), book.getTotalCopies(), book.getAvailableCopies());
    }

    public List<LibraryController.LoanDto> listLoans() {
        var actor = TenantContext.currentActorOrNull();
        boolean studentOnly = actor != null && actor.hasRole("STUDENT")
                && !actor.hasRole("PRINCIPAL") && !actor.hasRole("SCHOOL_ADMIN") && !actor.hasRole("LIBRARIAN");

        List<LibraryLoan> loans = studentOnly
                ? studentRepository.findByUserId(actor.userId())
                        .map(s -> loanRepository.findByStudentIdOrderByIssuedAtDesc(s.getId()))
                        .orElse(List.of())
                : loanRepository.findAllByOrderByIssuedAtDesc();

        Map<UUID, String> bookTitles = bookRepository.findAll().stream()
                .collect(Collectors.toMap(LibraryBook::getId, LibraryBook::getTitle));
        Map<UUID, Student> students = studentRepository.findAll().stream()
                .collect(Collectors.toMap(Student::getId, s -> s));

        return loans.stream().map(l -> {
            Student s = students.get(l.getStudentId());
            String studentName = s != null ? s.getFirstName() + " " + s.getLastName() : "";
            return new LibraryController.LoanDto(
                    l.getId(), l.getBookId(), bookTitles.getOrDefault(l.getBookId(), ""),
                    l.getStudentId(), studentName, l.getIssuedAt(), l.getDueDate(),
                    l.getReturnedAt(), l.getStatus(), l.getFineMinor(), l.isFinePaid()
            );
        }).toList();
    }

    @Transactional
    public LibraryController.LoanDto issueBook(LibraryController.IssueBookRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        LibraryBook book = bookRepository.findById(req.bookId())
                .orElseThrow(() -> new DomainNotFoundException("Book not found"));
        if (book.getAvailableCopies() <= 0) {
            throw new DomainConflictException("Book is not available for loan");
        }
        book.setAvailableCopies(book.getAvailableCopies() - 1);
        bookRepository.save(book);

        LibraryLoan loan = new LibraryLoan();
        loan.setId(UUID.randomUUID());
        loan.setTenantId(tenantId);
        loan.setBookId(req.bookId());
        loan.setStudentId(req.studentId());
        loan.setIssuedAt(LocalDate.now());
        loan.setDueDate(req.dueDate());
        loan.setStatus("ISSUED");
        loanRepository.save(loan);

        tenantLookupService.recordAudit("BOOK_ISSUED", "library_loan", loan.getId().toString(), "{\"bookId\":\"" + req.bookId() + "\"}");
        return listLoans().stream().filter(l -> l.id().equals(loan.getId())).findFirst().orElseThrow();
    }

    @Transactional
    public LibraryController.LoanDto returnBook(UUID loanId) {
        LibraryLoan loan = loanRepository.findById(loanId)
                .filter(l -> "ISSUED".equals(l.getStatus()))
                .orElseThrow(() -> new DomainNotFoundException("Active loan not found"));

        long overdueDays = Math.max(0, ChronoUnit.DAYS.between(loan.getDueDate(), LocalDate.now()));
        long fineMinor = Math.max(loan.getFineMinor(), overdueDays * 100L);
        loan.setStatus("RETURNED");
        loan.setReturnedAt(LocalDate.now());
        loan.setFineMinor(fineMinor);
        if (fineMinor == 0) {
            loan.setFinePaid(true);
        }
        loanRepository.save(loan);

        LibraryBook book = bookRepository.findById(loan.getBookId())
                .orElseThrow(() -> new DomainNotFoundException("Book not found"));
        book.setAvailableCopies(book.getAvailableCopies() + 1);
        bookRepository.save(book);

        tenantLookupService.recordAudit("BOOK_RETURNED", "library_loan", loanId.toString(), "{\"fineMinor\":" + fineMinor + "}");
        log.info("Returned library loan={} fineMinor={}", loanId, fineMinor);
        return listLoans().stream().filter(l -> l.id().equals(loanId)).findFirst().orElseThrow();
    }

    @Transactional
    public LibraryController.LoanDto assessFine(UUID loanId, long fineMinor) {
        LibraryLoan loan = loanRepository.findById(loanId)
                .orElseThrow(() -> new DomainNotFoundException("Loan not found"));
        loan.setFineMinor(fineMinor);
        loan.setFinePaid(false);
        loanRepository.save(loan);

        tenantLookupService.recordAudit("LIBRARY_FINE_ASSESSED", "library_loan", loanId.toString(),
                "{\"fineMinor\":" + fineMinor + "}");
        return listLoans().stream().filter(l -> l.id().equals(loanId)).findFirst().orElseThrow();
    }

    @Transactional
    public LibraryController.LoanDto payFine(UUID loanId) {
        LibraryLoan loan = loanRepository.findById(loanId)
                .orElseThrow(() -> new DomainNotFoundException("Loan not found"));
        loan.setFinePaid(true);
        loanRepository.save(loan);

        tenantLookupService.recordAudit("LIBRARY_FINE_PAID", "library_loan", loanId.toString(), "{}");
        return listLoans().stream().filter(l -> l.id().equals(loanId)).findFirst().orElseThrow();
    }
}
