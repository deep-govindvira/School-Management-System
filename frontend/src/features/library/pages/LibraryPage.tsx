import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { downloadCsv } from '../../../utils/exportUtils';
import { aiService } from '../../ai/services/aiService';
import { useAuth } from '../../auth';
import { useLibrary } from '../hooks/useLibrary';
import type { BookSummary } from '../types';

export function LibraryPage() {
  const { hasRole } = useAuth();
  const { notifyError } = useWorkspace();
  const {
    books,
    loans,
    borrowers,
    loading,
    addBook,
    updateBook,
    deleteBook,
    issueLoan,
    returnLoan,
  } = useLibrary();

  const canManage = hasRole('LIBRARIAN') || hasRole('PRINCIPAL') || hasRole('SCHOOL_ADMIN');
  const today = new Date().toISOString().slice(0, 10);

  const [activeView, setActiveView] = useState<'CATALOG' | 'LOANS'>('CATALOG');
  const [loanFilter, setLoanFilter] = useState<'ALL' | 'ISSUED' | 'OVERDUE' | 'RETURNED'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [semanticIds, setSemanticIds] = useState<string[] | null>(null);
  const [searchingAi, setSearchingAi] = useState(false);
  const [showAddBook, setShowAddBook] = useState(false);
  const [showIssueLoan, setShowIssueLoan] = useState(false);

  // Add book state
  const [isbn, setIsbn] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [totalCopies, setTotalCopies] = useState(3);

  // Issue loan state
  const [bookId, setBookId] = useState('');
  const [borrowerUserId, setBorrowerUserId] = useState('');
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));

  // Edit book modal
  const [editingBook, setEditingBook] = useState<BookSummary | null>(null);
  const [savingBookEdit, setSavingBookEdit] = useState(false);

  // Delete book modal
  const [pendingDelete, setPendingDelete] = useState<BookSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const query = searchTerm.trim().toLowerCase();
  const filteredBooks = books
    .filter((b) => {
      if (semanticIds !== null && query) {
        return semanticIds.includes(b.id);
      }
      if (!query) return true;
      return (
        b.title.toLowerCase().includes(query) ||
        b.author.toLowerCase().includes(query) ||
        b.isbn.toLowerCase().includes(query)
      );
    })
    .sort((a, b) => {
      if (semanticIds === null) return 0;
      return semanticIds.indexOf(a.id) - semanticIds.indexOf(b.id);
    });

  const filteredLoans = loans.filter((l) => {
    if (loanFilter === 'ISSUED' && l.status !== 'ISSUED') return false;
    if (loanFilter === 'RETURNED' && l.status !== 'RETURNED') return false;
    if (loanFilter === 'OVERDUE' && !(l.status === 'ISSUED' && l.dueDate < today)) return false;
    if (!query) return true;
    return (
      l.bookTitle.toLowerCase().includes(query) ||
      l.bookIsbn.toLowerCase().includes(query) ||
      l.borrowerName.toLowerCase().includes(query) ||
      l.borrowerEmail.toLowerCase().includes(query)
    );
  });

  async function handleSaveBookEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingBook) return;
    setSavingBookEdit(true);
    try {
      await updateBook(editingBook.id, {
        title: editingBook.title,
        author: editingBook.author,
        totalCopies: editingBook.totalCopies,
      });
      setEditingBook(null);
    } catch (err) {
      notifyError(err);
    } finally {
      setSavingBookEdit(false);
    }
  }

  const availableBooks = books.filter((b) => b.availableCopies > 0);
  const activeLoansCount = loans.filter((l) => l.status === 'ISSUED').length;

  async function handleAddBook(e: FormEvent) {
    e.preventDefault();
    try {
      await addBook({ isbn, title, author, totalCopies });
      setIsbn('');
      setTitle('');
      setAuthor('');
      setTotalCopies(3);
      setShowAddBook(false);
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleIssueLoan(e: FormEvent) {
    e.preventDefault();
    try {
      await issueLoan({ bookId, borrowerUserId, dueDate });
      setBookId('');
      setBorrowerUserId('');
      setShowIssueLoan(false);
      setActiveView('LOANS');
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleConfirmDeleteBook() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteBook(pendingDelete.id, pendingDelete.title);
      setPendingDelete(null);
    } catch (err) {
      notifyError(err);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      {canManage && showAddBook && (
        <Card
          title={
            <>
              <i className="bi bi-book-half text-primary me-2" />
              Add Book to Catalog
            </>
          }
          actions={
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setShowAddBook(false)}>
              Cancel
            </button>
          }
        >
          <form onSubmit={handleAddBook}>
            <div className="row g-3">
              <div className="col-md-3">
                <Input
                  label="ISBN"
                  value={isbn}
                  onChange={(e) => setIsbn(e.target.value)}
                  placeholder="978-8173711466"
                  required
                />
              </div>
              <div className="col-md-4">
                <Input
                  label="Book Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Wings of Fire"
                  required
                />
              </div>
              <div className="col-md-3">
                <Input
                  label="Author"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="e.g. A.P.J. Abdul Kalam"
                  required
                />
              </div>
              <div className="col-md-2">
                <Input
                  label="Copies"
                  type="number"
                  min={1}
                  value={totalCopies}
                  onChange={(e) => setTotalCopies(Number(e.target.value))}
                  required
                />
              </div>
            </div>
            <div className="mt-3">
              <Button type="submit" variant="primary">
                <i className="bi bi-check2-circle me-1" />
                Save Book
              </Button>
            </div>
          </form>
        </Card>
      )}

      {canManage && showIssueLoan && (
        <Card
          title={
            <>
              <i className="bi bi-journal-arrow-up text-primary me-2" />
              Issue Book Loan
            </>
          }
          actions={
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setShowIssueLoan(false)}>
              Cancel
            </button>
          }
        >
          <form onSubmit={handleIssueLoan}>
            <div className="row g-3">
              <div className="col-md-5">
                <label className="form-label fw-semibold small mb-1">Book (Available Copies)</label>
                <select
                  className="form-select"
                  value={bookId}
                  onChange={(e) => setBookId(e.target.value)}
                  required
                >
                  <option value="">Select book...</option>
                  {availableBooks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title} ({b.availableCopies}/{b.totalCopies} available)
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-4">
                <label className="form-label fw-semibold small mb-1">Borrower</label>
                <select
                  className="form-select"
                  value={borrowerUserId}
                  onChange={(e) => setBorrowerUserId(e.target.value)}
                  required
                >
                  <option value="">Select school member...</option>
                  {borrowers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} ({u.email})
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-3">
                <Input
                  label="Due Date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="mt-3">
              <Button type="submit" variant="primary" disabled={availableBooks.length === 0}>
                <i className="bi bi-check2-circle me-1" />
                Issue Book
              </Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? (
        <Loader message="Loading school library..." />
      ) : (
        <Card
          title={
            <>
              <i className="bi bi-book-fill text-primary me-2" />
              School Library
            </>
          }
          actions={
            <div className="d-flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={() => {
                  if (activeView === 'CATALOG') {
                    downloadCsv(
                      'library-catalog.csv',
                      ['ISBN', 'Title', 'Author', 'Available Copies', 'Total Copies'],
                      filteredBooks.map((b) => [b.isbn, b.title, b.author, b.availableCopies, b.totalCopies]),
                    );
                  } else {
                    downloadCsv(
                      'library-loans.csv',
                      ['Book Title', 'ISBN', 'Borrower', 'Email', 'Issued At', 'Due Date', 'Status', 'Returned At'],
                      filteredLoans.map((l) => [
                        l.bookTitle,
                        l.bookIsbn,
                        l.borrowerName,
                        l.borrowerEmail,
                        l.issuedAt,
                        l.dueDate,
                        l.status,
                        l.returnedAt,
                      ]),
                    );
                  }
                }}
              >
                <i className="bi bi-download me-1" />
                Export CSV
              </button>
              {canManage && !showAddBook && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  onClick={() => {
                    setShowAddBook(true);
                    setShowIssueLoan(false);
                  }}
                >
                  <i className="bi bi-plus-lg me-1" />
                  Add Book
                </button>
              )}
              {canManage && !showIssueLoan && (
                <Button
                  variant="primary"
                  onClick={() => {
                    setShowIssueLoan(true);
                    setShowAddBook(false);
                  }}
                >
                  <i className="bi bi-journal-arrow-up me-1" />
                  Issue Book
                </Button>
              )}
            </div>
          }
        >
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <ul className="nav nav-pills">
              <li className="nav-item">
                <button
                  type="button"
                  className={`nav-link ${activeView === 'CATALOG' ? 'active' : ''}`}
                  onClick={() => setActiveView('CATALOG')}
                >
                  Book Catalog ({books.length})
                </button>
              </li>
              <li className="nav-item">
                <button
                  type="button"
                  className={`nav-link ${activeView === 'LOANS' ? 'active' : ''}`}
                  onClick={() => setActiveView('LOANS')}
                >
                  {canManage ? 'Borrowed Books' : 'My Borrowed Books'} ({activeLoansCount} active)
                </button>
              </li>
            </ul>

            <div className="d-flex flex-wrap gap-2">
              {activeView === 'LOANS' && (
                <select
                  className="form-select form-select-sm w-auto"
                  value={loanFilter}
                  onChange={(e) => setLoanFilter(e.target.value as 'ALL' | 'ISSUED' | 'OVERDUE' | 'RETURNED')}
                  aria-label="Filter library loans"
                >
                  <option value="ALL">All Loans</option>
                  <option value="ISSUED">Active Only</option>
                  <option value="OVERDUE">Overdue Only</option>
                  <option value="RETURNED">Returned Only</option>
                </select>
              )}
              <div className="input-group w-auto">
                <span className="input-group-text">
                  <i className="bi bi-search" />
                </span>
                <input
                  type="search"
                  className="form-control"
                  placeholder="Search books or borrowers..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setSemanticIds(null);
                  }}
                />
                {activeView === 'CATALOG' && searchTerm.trim().length > 1 && (
                  <button
                    type="button"
                    className={`btn ${semanticIds !== null ? 'btn-primary' : 'btn-outline-primary'}`}
                    disabled={searchingAi}
                    onClick={async () => {
                      setSearchingAi(true);
                      try {
                        const ids = await aiService.semanticLibrarySearch(searchTerm.trim());
                        setSemanticIds(ids);
                      } catch (err) {
                        notifyError(err);
                      } finally {
                        setSearchingAi(false);
                      }
                    }}
                    title="Semantic vector search via Gemini + pgvector"
                  >
                    <i className="bi bi-stars me-1" />
                    {searchingAi ? '...' : 'AI Search'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {activeView === 'CATALOG' ? (
            filteredBooks.length === 0 ? (
              <p className="text-muted mb-0">No books match the current search.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>ISBN</th>
                      <th>Title</th>
                      <th>Author</th>
                      <th>Availability</th>
                      {canManage && <th>Action</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBooks.map((book) => (
                      <tr key={book.id}>
                        <td className="font-monospace small">{book.isbn}</td>
                        <td className="fw-semibold">{book.title}</td>
                        <td>{book.author}</td>
                        <td>
                          <Badge tone={book.availableCopies > 0 ? 'green' : 'amber'}>
                            {book.availableCopies} / {book.totalCopies} available
                          </Badge>
                        </td>
                        {canManage && (
                          <td>
                            <div className="d-flex gap-1">
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => setEditingBook({ ...book })}
                              >
                                <i className="bi bi-pencil me-1" />
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                onClick={() => setPendingDelete(book)}
                              >
                                <i className="bi bi-trash" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : filteredLoans.length === 0 ? (
            <p className="text-muted mb-0">No library loan records found.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Book</th>
                    <th>Borrower</th>
                    <th>Issued</th>
                    <th>Due Date</th>
                    <th>Status</th>
                    {canManage && <th>Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredLoans.map((loan) => (
                    <tr key={loan.id}>
                      <td>
                        <div className="fw-semibold">{loan.bookTitle}</div>
                        <div className="font-monospace text-muted small">{loan.bookIsbn}</div>
                      </td>
                      <td>
                        <div className="fw-medium">{loan.borrowerName}</div>
                        <div className="text-muted small">{loan.borrowerEmail}</div>
                      </td>
                      <td className="text-nowrap small">{loan.issuedAt}</td>
                      <td className="text-nowrap small">{loan.dueDate}</td>
                      <td>
                        {loan.status === 'RETURNED' ? (
                          <div>
                            <Badge tone="green">RETURNED</Badge>
                            {loan.returnedAt && (
                              <div className="text-muted small mt-1">On {loan.returnedAt}</div>
                            )}
                          </div>
                        ) : loan.dueDate < today ? (
                          <Badge tone="red">OVERDUE</Badge>
                        ) : (
                          <Badge tone="amber">ISSUED</Badge>
                        )}
                      </td>
                      {canManage && (
                        <td>
                          {loan.status === 'ISSUED' && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-success"
                              onClick={() => void returnLoan(loan.id, loan.bookTitle).catch(notifyError)}
                            >
                              <i className="bi bi-box-arrow-in-left me-1" />
                              Mark Returned
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {editingBook && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <form onSubmit={handleSaveBookEdit}>
                <div className="modal-header">
                  <h5 className="modal-title fw-semibold">
                    <i className="bi bi-pencil-square text-primary me-2" />
                    Edit Book — {editingBook.isbn}
                  </h5>
                  <button type="button" className="btn-close" onClick={() => setEditingBook(null)} />
                </div>
                <div className="modal-body d-flex flex-column gap-3">
                  <Input
                    label="Book Title"
                    value={editingBook.title}
                    onChange={(e) => setEditingBook({ ...editingBook, title: e.target.value })}
                    required
                  />
                  <Input
                    label="Author"
                    value={editingBook.author}
                    onChange={(e) => setEditingBook({ ...editingBook, author: e.target.value })}
                    required
                  />
                  <Input
                    label="Total Copies"
                    type="number"
                    min={1}
                    value={editingBook.totalCopies}
                    onChange={(e) => setEditingBook({ ...editingBook, totalCopies: Number(e.target.value) })}
                    required
                  />
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setEditingBook(null)}
                    disabled={savingBookEdit}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={savingBookEdit}>
                    {savingBookEdit ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {pendingDelete && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header">
                <h5 className="modal-title fw-semibold">
                  <i className="bi bi-exclamation-triangle-fill text-danger me-2" />
                  Delete Library Book
                </h5>
                <button type="button" className="btn-close" onClick={() => setPendingDelete(null)} />
              </div>
              <div className="modal-body">
                <p className="mb-0">
                  Remove <strong>{pendingDelete.title}</strong> (ISBN {pendingDelete.isbn}) from the school
                  library catalog?
                </p>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setPendingDelete(null)}
                  disabled={deleting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleConfirmDeleteBook}
                  disabled={deleting}
                >
                  {deleting ? 'Deleting...' : 'Delete Book'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
