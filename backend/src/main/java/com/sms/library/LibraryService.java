package com.sms.library;

import com.sms.ai.KnowledgeChunkService;
import com.sms.audit.AuditService;
import com.sms.identity.User;
import com.sms.identity.UserRepository;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class LibraryService {

    private final LibraryBookRepository bookRepository;
    private final LibraryLoanRepository loanRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;
    private final KnowledgeChunkService knowledgeChunkService;

    public LibraryService(
            LibraryBookRepository bookRepository,
            LibraryLoanRepository loanRepository,
            UserRepository userRepository,
            AuditService auditService,
            KnowledgeChunkService knowledgeChunkService) {
        this.bookRepository = bookRepository;
        this.loanRepository = loanRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.knowledgeChunkService = knowledgeChunkService;
    }

    public LibraryController.LibraryOverview listOverview() {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        boolean isManager = actor != null && (actor.hasRole("LIBRARIAN") || actor.hasRole("PRINCIPAL") || actor.hasRole("SCHOOL_ADMIN"));

        List<LibraryBook> allBooks = bookRepository.findAllByOrderByTitleAsc();
        Map<UUID, LibraryBook> booksById = allBooks.stream()
                .collect(Collectors.toMap(LibraryBook::getId, b -> b));

        List<User> allUsers = userRepository.findAllByOrderByFullNameAsc();
        Map<UUID, User> usersById = allUsers.stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));

        List<LibraryLoan> loans = isManager
                ? loanRepository.findAllByOrderByIssuedAtDesc()
                : (actor == null ? List.of() : loanRepository.findByBorrowerUserIdOrderByIssuedAtDesc(actor.userId()));

        List<LibraryController.BookSummary> bookDtos = allBooks.stream()
                .map(b -> new LibraryController.BookSummary(
                        b.getId(), b.getIsbn(), b.getTitle(), b.getAuthor(),
                        b.getTotalCopies(), b.getAvailableCopies()))
                .toList();

        List<LibraryController.LoanSummary> loanDtos = loans.stream()
                .map(l -> toLoanSummary(l, booksById, usersById))
                .toList();

        List<LibraryController.BorrowerOption> borrowers = isManager
                ? allUsers.stream()
                        .filter(u -> "ACTIVE".equals(u.getStatus()))
                        .map(u -> new LibraryController.BorrowerOption(u.getId(), u.getFullName(), u.getEmail()))
                        .toList()
                : List.of();

        return new LibraryController.LibraryOverview(bookDtos, loanDtos, borrowers);
    }

    @Transactional
    public LibraryController.BookSummary addBook(LibraryController.AddBookRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        String isbn = req.isbn().trim();
        if (bookRepository.existsByIsbnIgnoreCase(isbn)) {
            throw new DomainConflictException("A book with ISBN " + isbn + " already exists in this school library");
        }
        int copies = Math.max(req.totalCopies(), 1);
        LibraryBook book = new LibraryBook();
        book.setId(UUID.randomUUID());
        book.setTenantId(tenantId);
        book.setIsbn(isbn);
        book.setTitle(req.title().trim());
        book.setAuthor(req.author().trim());
        book.setTotalCopies(copies);
        book.setAvailableCopies(copies);
        LibraryBook saved = bookRepository.save(book);

        auditService.record("LIBRARY_BOOK_ADDED", "LIBRARY_BOOK", saved.getId().toString(),
                "Added book '" + saved.getTitle() + "' (" + saved.getIsbn() + "), copies: " + saved.getTotalCopies());
        indexBook(saved);

        return new LibraryController.BookSummary(
                saved.getId(), saved.getIsbn(), saved.getTitle(), saved.getAuthor(),
                saved.getTotalCopies(), saved.getAvailableCopies());
    }

    @Transactional
    public LibraryController.BookSummary updateBook(UUID bookId, LibraryController.UpdateBookRequest req) {
        LibraryBook book = bookRepository.findById(bookId)
                .orElseThrow(() -> new DomainNotFoundException("Book not found"));
        long issuedCount = loanRepository.countByBookIdAndStatus(bookId, "ISSUED");
        if (req.totalCopies() < issuedCount) {
            throw new DomainConflictException(
                    "Total copies (" + req.totalCopies() + ") cannot be less than currently issued copies (" + issuedCount + ")");
        }
        book.setTitle(req.title().trim());
        book.setAuthor(req.author().trim());
        book.setTotalCopies(req.totalCopies());
        book.setAvailableCopies(req.totalCopies() - (int) issuedCount);
        LibraryBook saved = bookRepository.save(book);

        auditService.record("LIBRARY_BOOK_UPDATED", "LIBRARY_BOOK", saved.getId().toString(),
                "Updated '" + saved.getTitle() + "' (copies: " + saved.getTotalCopies() + ")");
        indexBook(saved);

        return new LibraryController.BookSummary(
                saved.getId(), saved.getIsbn(), saved.getTitle(), saved.getAuthor(),
                saved.getTotalCopies(), saved.getAvailableCopies());
    }

    @Transactional
    public void deleteBook(UUID bookId) {
        LibraryBook book = bookRepository.findById(bookId)
                .orElseThrow(() -> new DomainNotFoundException("Book not found"));
        if (loanRepository.existsByBookIdAndStatus(bookId, "ISSUED")) {
            throw new DomainConflictException("Cannot delete a book that currently has active issued loans");
        }
        String title = book.getTitle();
        UUID tenantId = book.getTenantId();
        bookRepository.delete(book);
        knowledgeChunkService.deleteSourceChunk(tenantId, "LIBRARY_BOOK", bookId);
        auditService.record("LIBRARY_BOOK_DELETED", "LIBRARY_BOOK", bookId.toString(),
                "Deleted book '" + title + "'");
    }

    @Transactional
    public LibraryController.LoanSummary issueLoan(LibraryController.IssueLoanRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();

        LibraryBook book = bookRepository.findById(req.bookId())
                .orElseThrow(() -> new DomainNotFoundException("Book not found"));
        if (book.getAvailableCopies() < 1) {
            throw new DomainConflictException("No available copies remaining for '" + book.getTitle() + "'");
        }

        User borrower = userRepository.findById(req.borrowerUserId())
                .orElseThrow(() -> new DomainNotFoundException("Borrower user not found"));
        if (!"ACTIVE".equals(borrower.getStatus())) {
            throw new DomainConflictException("Cannot issue a book to a suspended user");
        }
        LocalDate dueDate = req.dueDate() != null ? req.dueDate() : LocalDate.now().plusDays(14);
        if (dueDate.isBefore(LocalDate.now())) {
            throw new IllegalArgumentException("Due date cannot be in the past");
        }

        book.setAvailableCopies(book.getAvailableCopies() - 1);
        bookRepository.save(book);

        LibraryLoan loan = new LibraryLoan();
        loan.setId(UUID.randomUUID());
        loan.setTenantId(tenantId);
        loan.setBookId(book.getId());
        loan.setBorrowerUserId(borrower.getId());
        loan.setIssuedAt(LocalDate.now());
        loan.setDueDate(dueDate);
        loan.setStatus("ISSUED");
        loan.setIssuedByUserId(actor != null ? actor.userId() : null);
        LibraryLoan saved = loanRepository.save(loan);

        auditService.record("LIBRARY_LOAN_ISSUED", "LIBRARY_LOAN", saved.getId().toString(),
                "Issued '" + book.getTitle() + "' to " + borrower.getFullName() + " (due " + dueDate + ")");

        return new LibraryController.LoanSummary(
                saved.getId(), book.getId(), book.getTitle(), book.getIsbn(),
                borrower.getId(), borrower.getFullName(), borrower.getEmail(),
                saved.getIssuedAt(), saved.getDueDate(), saved.getReturnedAt(), saved.getStatus());
    }

    @Transactional
    public LibraryController.LoanSummary returnLoan(UUID loanId) {
        LibraryLoan loan = loanRepository.findById(loanId)
                .orElseThrow(() -> new DomainNotFoundException("Loan record not found"));
        if ("RETURNED".equals(loan.getStatus())) {
            throw new DomainConflictException("This loan has already been marked as returned");
        }

        LibraryBook book = bookRepository.findById(loan.getBookId())
                .orElseThrow(() -> new DomainNotFoundException("Associated book not found"));
        User borrower = userRepository.findById(loan.getBorrowerUserId()).orElse(null);

        loan.setStatus("RETURNED");
        loan.setReturnedAt(LocalDate.now());
        LibraryLoan saved = loanRepository.save(loan);

        book.setAvailableCopies(Math.min(book.getTotalCopies(), book.getAvailableCopies() + 1));
        bookRepository.save(book);

        auditService.record("LIBRARY_LOAN_RETURNED", "LIBRARY_LOAN", saved.getId().toString(),
                "Returned '" + book.getTitle() + "' from " + (borrower != null ? borrower.getFullName() : "borrower"));

        return new LibraryController.LoanSummary(
                saved.getId(), book.getId(), book.getTitle(), book.getIsbn(),
                loan.getBorrowerUserId(),
                borrower != null ? borrower.getFullName() : "Unknown",
                borrower != null ? borrower.getEmail() : "",
                saved.getIssuedAt(), saved.getDueDate(), saved.getReturnedAt(), saved.getStatus());
    }

    private void indexBook(LibraryBook b) {
        knowledgeChunkService.upsertSourceChunk(
                b.getTenantId(),
                "LIBRARY_BOOK",
                b.getId(),
                null,
                b.getTitle(),
                "Library Book: " + b.getTitle() + " by " + b.getAuthor() + " (ISBN " + b.getIsbn()
                        + "), " + b.getAvailableCopies() + " of " + b.getTotalCopies() + " copies available.");
    }

    private LibraryController.LoanSummary toLoanSummary(
            LibraryLoan loan,
            Map<UUID, LibraryBook> booksById,
            Map<UUID, User> usersById) {
        LibraryBook book = booksById.get(loan.getBookId());
        User borrower = usersById.get(loan.getBorrowerUserId());
        return new LibraryController.LoanSummary(
                loan.getId(),
                loan.getBookId(),
                book != null ? book.getTitle() : "Unknown Book",
                book != null ? book.getIsbn() : "",
                loan.getBorrowerUserId(),
                borrower != null ? borrower.getFullName() : "Unknown User",
                borrower != null ? borrower.getEmail() : "",
                loan.getIssuedAt(),
                loan.getDueDate(),
                loan.getReturnedAt(),
                loan.getStatus());
    }
}
