import { httpRequest } from '../../../services/api';
import type {
  AddBookPayload,
  BookSummary,
  IssueLoanPayload,
  LibraryOverview,
  LoanSummary,
  UpdateBookPayload,
} from '../types';

export const libraryService = {
  getOverview: () => httpRequest<LibraryOverview>('/api/v1/school/library'),

  addBook: (payload: AddBookPayload) =>
    httpRequest<BookSummary>('/api/v1/school/library/books', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateBook: (bookId: string, payload: UpdateBookPayload) =>
    httpRequest<BookSummary>(`/api/v1/school/library/books/${bookId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteBook: (bookId: string) =>
    httpRequest<void>(`/api/v1/school/library/books/${bookId}`, {
      method: 'DELETE',
    }),

  issueLoan: (payload: IssueLoanPayload) =>
    httpRequest<LoanSummary>('/api/v1/school/library/loans', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  returnLoan: (loanId: string) =>
    httpRequest<LoanSummary>(`/api/v1/school/library/loans/${loanId}/return`, {
      method: 'PUT',
    }),
};
