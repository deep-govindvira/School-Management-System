import { Badge } from '../../../components/common/Badge';
import { Card } from '../../../components/common/Card';
import { Loader } from '../../../components/common/Loader';
import { useAuth } from '../../auth';
import { useWorkspace } from '../../../store/workspaceStore';
import { BookForms } from '../components/BookForms';
import { LoansTable } from '../components/LoansTable';
import { useLibrary } from '../hooks/useLibrary';

export function LibraryPage() {
  const { hasPerm } = useAuth();
  const { notifyError } = useWorkspace();
  const {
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
  } = useLibrary();

  const canManage = hasPerm('LIBRARY_MANAGE');

  return (
    <>
      <Loader loading={loading} message="Loading library catalog & loans..." />

      {canManage && (
        <BookForms
          books={books}
          students={students}
          issueBookId={issueBookId}
          issueStudentId={issueStudentId}
          onChangeIssueBookId={setIssueBookId}
          onChangeIssueStudentId={setIssueStudentId}
          onAddBook={(isbn, title, author, copies) => addBook(isbn, title, author, copies).catch(notifyError)}
          onIssueBook={() => issueSelectedBook().catch(notifyError)}
        />
      )}

      <Card title="Library Catalog">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>ISBN</th>
                <th>Title</th>
                <th>Author</th>
                <th>Total</th>
                <th>Available</th>
              </tr>
            </thead>
            <tbody>
              {books.map((b) => (
                <tr key={b.id}>
                  <td>{b.isbn}</td>
                  <td><strong>{b.title}</strong></td>
                  <td>{b.author}</td>
                  <td>{b.totalCopies}</td>
                  <td><Badge tone={b.availableCopies > 0 ? 'green' : 'red'}>{b.availableCopies}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <LoansTable
        loans={loans}
        canManage={canManage}
        onReturn={(id) => returnBook(id).catch(notifyError)}
        onAssessFine={(id) => assessFine(id).catch(notifyError)}
        onPayFine={(id) => payFine(id).catch(notifyError)}
      />
    </>
  );
}
