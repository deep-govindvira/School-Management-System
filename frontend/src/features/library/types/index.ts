export interface BookDto {
  id: string;
  isbn: string;
  title: string;
  author: string;
  totalCopies: number;
  availableCopies: number;
}

export interface LoanDto {
  id: string;
  bookId: string;
  bookTitle: string;
  studentId: string;
  studentName: string;
  issuedAt: string;
  dueDate: string;
  returnedAt: string | null;
  status: string;
  fineMinor: number;
  finePaid: boolean;
}
