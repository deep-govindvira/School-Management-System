interface LoaderProps {
  message?: string;
}

export function Loader({ message = 'Loading...' }: LoaderProps) {
  return (
    <div className="d-flex align-items-center gap-2 py-3 text-secondary">
      <div className="spinner-border spinner-border-sm text-primary" role="status" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
