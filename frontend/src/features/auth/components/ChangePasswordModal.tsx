import { useState, type FormEvent } from 'react';
import { Input } from '../../../components/common/Input';
import { useWorkspace } from '../../../store/workspaceStore';
import { getErrorMessage } from '../../../utils/validators';
import { authService } from '../services/authService';

interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
}

export function ChangePasswordModal({ open, onClose }: ChangePasswordModalProps) {
  const { notify } = useWorkspace();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  function handleClose() {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError(null);
    onClose();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await authService.changeOwnPassword(currentPassword, newPassword);
      notify('success', 'Your password has been updated.');
      handleClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to change password'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal d-block bg-dark bg-opacity-50"
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="changeOwnPasswordModalTitle"
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content shadow">
          <form onSubmit={handleSubmit}>
            <div className="modal-header">
              <h5 className="modal-title fw-bold d-flex align-items-center gap-2" id="changeOwnPasswordModalTitle">
                <i className="bi bi-key-fill text-primary" />
                <span>Change My Password</span>
              </h5>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                disabled={submitting}
                onClick={handleClose}
              />
            </div>
            <div className="modal-body d-flex flex-column gap-3">
              {error && (
                <div className="alert alert-danger py-2 d-flex align-items-center gap-2 mb-0" role="alert">
                  <i className="bi bi-exclamation-triangle-fill" />
                  <span>{error}</span>
                </div>
              )}
              <div>
                <label className="form-label small fw-semibold">
                  <i className="bi bi-lock me-1" /> Current Password
                </label>
                <Input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="form-label small fw-semibold">
                  <i className="bi bi-shield-lock me-1" /> New Password
                </label>
                <Input
                  type="password"
                  placeholder="Minimum 8 characters"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="form-label small fw-semibold">
                  <i className="bi bi-check2-square me-1" /> Confirm New Password
                </label>
                <Input
                  type="password"
                  placeholder="Re-enter new password"
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-outline-secondary d-inline-flex align-items-center gap-1"
                disabled={submitting}
                onClick={handleClose}
              >
                <i className="bi bi-x-lg" />
                <span>Cancel</span>
              </button>
              <button
                type="submit"
                className="btn btn-primary d-inline-flex align-items-center gap-1"
                disabled={submitting}
              >
                <i className="bi bi-check-lg" />
                <span>{submitting ? 'Updating...' : 'Update Password'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
