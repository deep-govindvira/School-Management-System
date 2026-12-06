export interface BookSummary {
  id: string;
  isbn: string;
  title: string;
  author: string;
  totalCopies: number;
  availableCopies: number;
}

export interface LoanSummary {
  id: string;
  bookId: string;
  bookTitle: string;
  bookIsbn: string;
  borrowerUserId: string;
  borrowerName: string;
  borrowerEmail: string;
  issuedAt: string;
  dueDate: string;
  returnedAt: string | null;
  status: 'ISSUED' | 'RETURNED';
}

export interface BorrowerOption {
  id: string;
  fullName: string;
  email: string;
}

export interface LibraryOverview {
  books: BookSummary[];
  loans: LoanSummary[];
  borrowers: BorrowerOption[];
}

export interface AddBookPayload {
  isbn: string;
  title: string;
  author: string;
  totalCopies: number;
}

export interface UpdateBookPayload {
  title: string;
  author: string;
  totalCopies: number;
}

export interface IssueLoanPayload {
  bookId: string;
  borrowerUserId: string;
  dueDate: string;
}
