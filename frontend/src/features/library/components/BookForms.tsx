import { useState, type FormEvent } from 'react';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import type { StudentRowDto } from '../../students/types';
import type { BookDto } from '../types';

interface BookFormsProps {
  books: BookDto[];
  students: StudentRowDto[];
  issueBookId: string;
  issueStudentId: string;
  onChangeIssueBookId: (id: string) => void;
  onChangeIssueStudentId: (id: string) => void;
  onAddBook: (isbn: string, title: string, author: string, copies: number) => Promise<void>;
  onIssueBook: () => Promise<void>;
}

export function BookForms({
  books,
  students,
  issueBookId,
  issueStudentId,
  onChangeIssueBookId,
  onChangeIssueStudentId,
  onAddBook,
  onIssueBook,
}: BookFormsProps) {
  const [isbn, setIsbn] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [copies, setCopies] = useState(3);

  async function handleAddBook(e: FormEvent) {
    e.preventDefault();
    await onAddBook(isbn, title, author, copies);
    setIsbn('');
    setTitle('');
    setAuthor('');
  }

  async function handleIssueBook(e: FormEvent) {
    e.preventDefault();
    await onIssueBook();
  }

  return (
    <Card title="Add Book & Issue Loan">
      <form onSubmit={handleAddBook} className="mb-3">
        <div className="row g-3 mb-3">
          <div className="col-12 col-sm-6 col-lg-3">
            <Input placeholder="ISBN" value={isbn} onChange={(e) => setIsbn(e.target.value)} required />
          </div>
          <div className="col-12 col-sm-6 col-lg-3">
            <Input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="col-12 col-sm-6 col-lg-3">
            <Input placeholder="Author" value={author} onChange={(e) => setAuthor(e.target.value)} required />
          </div>
          <div className="col-12 col-sm-6 col-lg-3">
            <Input type="number" min={1} value={copies} onChange={(e) => setCopies(Number(e.target.value))} required />
          </div>
        </div>
        <Button variant="primary" type="submit">Add Book</Button>
      </form>

      {books.length > 0 && students.length > 0 && (
        <form onSubmit={handleIssueBook}>
          <div className="row g-3 mb-3">
            <div className="col-12 col-md-6">
              <select className="form-select" value={issueBookId} onChange={(e) => onChangeIssueBookId(e.target.value)}>
                {books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} ({b.availableCopies} avail)
                  </option>
                ))}
              </select>
            </div>
            <div className="col-12 col-md-6">
              <select className="form-select" value={issueStudentId} onChange={(e) => onChangeIssueStudentId(e.target.value)}>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.firstName} {st.lastName} ({st.admissionNo})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <Button type="submit">Issue Selected Book</Button>
        </form>
      )}
    </Card>
  );
}
