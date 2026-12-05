interface LoaderProps {
  message?: string;
}

export function Loader({ message = 'Loading...' }: LoaderProps) {
  return (
    <div style={{ padding: '16px 0', color: 'var(--muted)', fontSize: '0.9rem' }}>
      {message}
    </div>
  );
}
