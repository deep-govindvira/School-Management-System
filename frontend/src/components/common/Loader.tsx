import { useDelayedLoading } from '../../hooks/useDelayedLoading';

interface LoaderProps {
  loading?: boolean;
  delayMs?: number;
  message?: string;
}

export function Loader({ loading = true, delayMs = 2000, message = 'Loading...' }: LoaderProps) {
  const visible = useDelayedLoading(loading, delayMs);

  if (!visible) {
    return null;
  }

  return (
    <div className="d-flex align-items-center justify-content-center gap-2 py-3 text-body-secondary">
      <div className="spinner-border spinner-border-sm text-primary" role="status" aria-hidden="true" />
      <span className="small fw-medium">{message}</span>
    </div>
  );
}
