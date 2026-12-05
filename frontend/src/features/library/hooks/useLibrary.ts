import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../auth';
import { useStudents } from '../../students';
import { useWorkspace } from '../../../store/workspaceStore';
import { libraryService } from '../services/libraryService';
import type { BookDto, LoanDto } from '../types';

export function useLibrary() {
  const { hasPerm } = useAuth();
  const { notify, notifyError } = useWorkspace();
  const { students } = useStudents();
  const [books, setBooks] = useState<BookDto[]>([]);
  const [loans, setLoans] = useState<LoanDto[]>([]);
  const [issueBookId, setIssueBookId] = useState('');
  const [issueStudentId, setIssueStudentId] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!hasPerm('LIBRARY_READ')) return;
    setLoading(true);
    try {
      const [b, l] = await Promise.all([libraryService.listBooks(), libraryService.listLoans()]);
      setBooks(b);
      setLoans(l);
      if (b.length > 0) setIssueBookId((prev) => prev || b[0].id);
    } finally {
      setLoading(false);
    }
  }, [hasPerm]);

  useEffect(() => {
    if (students.length > 0) {
      setIssueStudentId((prev) => prev || students[0].id);
    }
  }, [students]);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const addBook = async (isbn: string, title: string, author: string, copies: number) => {
    await libraryService.addBook(isbn, title, author, copies);
    notify('success', 'Book added to catalog');
    setBooks(await libraryService.listBooks());
  };

  const issueSelectedBook = async () => {
    await libraryService.issueBook(issueBookId, issueStudentId, '2026-12-20');
    notify('success', 'Book issued to student');
    await load();
  };

  const returnBook = async (loanId: string) => {
    await libraryService.returnBook(loanId);
    await load();
  };

  const assessFine = async (loanId: string, fineMinor = 5000) => {
    await libraryService.assessFine(loanId, fineMinor);
    setLoans(await libraryService.listLoans());
  };

  const payFine = async (loanId: string) => {
    await libraryService.payFine(loanId);
    setLoans(await libraryService.listLoans());
  };

  return {
    books,
    loans,
    students,
    issueBookId,
    setIssueBookId,
    issueStudentId,
    setIssueStudentId,
    loading,
    addBook,
    issueSelectedBook,
    returnBook,
    assessFine,
    payFine,
  };
}
