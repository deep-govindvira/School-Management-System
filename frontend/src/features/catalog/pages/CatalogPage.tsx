import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { useAuth } from '../../auth';
import { useCatalog } from '../hooks/useCatalog';

const INR_FMT = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

export function CatalogPage() {
  const { hasRole } = useAuth();
  const { notifyError } = useWorkspace();
  const canEditSubjects = hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL');
  const canEditFees = canEditSubjects || hasRole('ACCOUNTANT');

  const {
    subjects,
    feeTemplates,
    loading,
    createSubject,
    deleteSubject,
    createFeeTemplate,
    deleteFeeTemplate,
  } = useCatalog();

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [feeTitle, setFeeTitle] = useState('');
  const [amountInr, setAmountInr] = useState(5000);

  async function handleAddSubject(e: FormEvent) {
    e.preventDefault();
    try {
      await createSubject({ code, name });
      setCode('');
      setName('');
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleAddFeeTemplate(e: FormEvent) {
    e.preventDefault();
    try {
      await createFeeTemplate({ title: feeTitle, amountInr });
      setFeeTitle('');
      setAmountInr(5000);
    } catch (err) {
      notifyError(err);
    }
  }

  if (loading) {
    return <Loader message="Loading subjects & fee heads..." />;
  }

  return (
    <div className="row g-4">
      <div className="col-lg-6">
        <Card
          title={
            <>
              <i className="bi bi-journals text-primary me-2" />
              School Subjects ({subjects.length})
            </>
          }
        >
          {canEditSubjects && (
            <form onSubmit={handleAddSubject} className="row g-2 align-items-end mb-3 pb-3 border-bottom">
              <div className="col-sm-4">
                <Input
                  label="Code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="BIO-10"
                  required
                />
              </div>
              <div className="col-sm-5">
                <Input
                  label="Subject Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Biology (NCERT)"
                  required
                />
              </div>
              <div className="col-sm-3">
                <Button type="submit" variant="primary" className="w-100">
                  Add
                </Button>
              </div>
            </form>
          )}

          {subjects.length === 0 ? (
            <p className="text-muted mb-0">No subjects defined yet.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-sm table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Code</th>
                    <th>Subject Name</th>
                    {canEditSubjects && <th>Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {subjects.map((sub) => (
                    <tr key={sub.id}>
                      <td>
                        <Badge tone="blue">{sub.code}</Badge>
                      </td>
                      <td className="fw-medium">{sub.name}</td>
                      {canEditSubjects && (
                        <td>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => void deleteSubject(sub.id, sub.name).catch(notifyError)}
                          >
                            <i className="bi bi-trash" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <div className="col-lg-6">
        <Card
          title={
            <>
              <i className="bi bi-tags-fill text-primary me-2" />
              Fee Heads &amp; Default Amounts ({feeTemplates.length})
            </>
          }
        >
          {canEditFees && (
            <form onSubmit={handleAddFeeTemplate} className="row g-2 align-items-end mb-3 pb-3 border-bottom">
              <div className="col-sm-5">
                <Input
                  label="Fee Head Title"
                  value={feeTitle}
                  onChange={(e) => setFeeTitle(e.target.value)}
                  placeholder="Exam Registration Fee"
                  required
                />
              </div>
              <div className="col-sm-4">
                <Input
                  label="Amount (₹)"
                  type="number"
                  min={1}
                  value={amountInr}
                  onChange={(e) => setAmountInr(Number(e.target.value))}
                  required
                />
              </div>
              <div className="col-sm-3">
                <Button type="submit" variant="primary" className="w-100">
                  Add
                </Button>
              </div>
            </form>
          )}

          {feeTemplates.length === 0 ? (
            <p className="text-muted mb-0">No fee templates configured yet.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-sm table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Fee Title</th>
                    <th>Standard Amount</th>
                    {canEditFees && <th>Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {feeTemplates.map((tpl) => (
                    <tr key={tpl.id}>
                      <td className="fw-medium">{tpl.title}</td>
                      <td className="fw-semibold">{INR_FMT.format(tpl.amountMinor / 100)}</td>
                      {canEditFees && (
                        <td>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => void deleteFeeTemplate(tpl.id, tpl.title).catch(notifyError)}
                          >
                            <i className="bi bi-trash" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
