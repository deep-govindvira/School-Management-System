import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { libraryService } from '../services/libraryService';
import type {
  AddBookPayload,
  BookSummary,
  BorrowerOption,
  IssueLoanPayload,
  LoanSummary,
  UpdateBookPayload,
} from '../types';

export function useLibrary() {
  const { notify, notifyError } = useWorkspace();
  const [books, setBooks] = useState<BookSummary[]>([]);
  const [loans, setLoans] = useState<LoanSummary[]>([]);
  const [borrowers, setBorrowers] = useState<BorrowerOption[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await libraryService.getOverview();
      setBooks(data.books);
      setLoans(data.loans);
      setBorrowers(data.borrowers);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const addBook = async (payload: AddBookPayload) => {
    const book = await libraryService.addBook(payload);
    notify('success', `Added '${book.title}' (${book.totalCopies} copies) to catalog`);
    await load();
  };

  const updateBook = async (bookId: string, payload: UpdateBookPayload) => {
    const updated = await libraryService.updateBook(bookId, payload);
    notify('success', `Updated '${updated.title}' (${updated.totalCopies} copies)`);
    await load();
  };

  const deleteBook = async (bookId: string, title: string) => {
    await libraryService.deleteBook(bookId);
    notify('success', `Removed '${title}' from catalog`);
    await load();
  };

  const issueLoan = async (payload: IssueLoanPayload) => {
    const loan = await libraryService.issueLoan(payload);
    notify('success', `Issued '${loan.bookTitle}' to ${loan.borrowerName}`);
    await load();
  };

  const returnLoan = async (loanId: string, bookTitle: string) => {
    await libraryService.returnLoan(loanId);
    notify('success', `Marked '${bookTitle}' as returned`);
    await load();
  };

  return {
    books,
    loans,
    borrowers,
    loading,
    addBook,
    updateBook,
    deleteBook,
    issueLoan,
    returnLoan,
  };
}
