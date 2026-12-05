import { httpRequest } from '../../../services/api';
import type { BookDto, LoanDto } from '../types';

export const libraryService = {
  listBooks: () => httpRequest<BookDto[]>('/api/v1/library/books'),
  addBook: (isbn: string, title: string, author: string, totalCopies: number) =>
    httpRequest<BookDto>('/api/v1/library/books', {
      method: 'POST',
      body: JSON.stringify({ isbn, title, author, totalCopies }),
    }),
  listLoans: () => httpRequest<LoanDto[]>('/api/v1/library/loans'),
  issueBook: (bookId: string, studentId: string, dueDate: string) =>
    httpRequest<LoanDto>('/api/v1/library/loans', {
      method: 'POST',
      body: JSON.stringify({ bookId, studentId, dueDate }),
    }),
  returnBook: (loanId: string) =>
    httpRequest<LoanDto>(`/api/v1/library/loans/${loanId}/return`, { method: 'POST' }),
  assessFine: (loanId: string, fineMinor: number) =>
    httpRequest<LoanDto>(`/api/v1/library/loans/${loanId}/assess-fine`, {
      method: 'POST',
      body: JSON.stringify({ fineMinor }),
    }),
  payFine: (loanId: string) =>
    httpRequest<LoanDto>(`/api/v1/library/loans/${loanId}/pay-fine`, { method: 'POST' }),
};
