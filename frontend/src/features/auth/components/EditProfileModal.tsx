import { useEffect, useState, type FormEvent } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { useAuth } from '../hooks/useAuth';
import { authService } from '../services/authService';

interface EditProfileModalProps {
  open: boolean;
  onClose: () => void;
}

export function EditProfileModal({ open, onClose }: EditProfileModalProps) {
  const { me, refreshMe } = useAuth();
  const { notify, notifyError } = useWorkspace();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open && me) {
      setFullName(me.fullName);
      setPhone(me.phone ?? '');
    }
  }, [open, me]);

  if (!open || !me) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await authService.updateOwnProfile(fullName, phone);
      await refreshMe();
      notify('success', 'Profile details updated.');
      onClose();
    } catch (err) {
      notifyError(err);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1} role="dialog" aria-modal="true">
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content shadow">
          <form onSubmit={handleSubmit}>
            <div className="modal-header">
              <h5 className="modal-title fw-bold d-flex align-items-center gap-2">
                <i className="bi bi-person-lines-fill text-primary" />
                <span>Edit My Profile</span>
              </h5>
              <button type="button" className="btn-close" onClick={onClose} aria-label="Close" />
            </div>
            <div className="modal-body d-flex flex-column gap-3">
              <div>
                <label className="form-label fw-semibold small mb-1">Email Address</label>
                <input type="email" className="form-control" value={me.email} disabled readOnly />
              </div>
              <div>
                <label className="form-label fw-semibold small mb-1">Full Name</label>
                <input
                  type="text"
                  className="form-control"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="form-label fw-semibold small mb-1">Phone Number (Optional)</label>
                <input
                  type="text"
                  className="form-control"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91-98450-11002"
                />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={submitting}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
