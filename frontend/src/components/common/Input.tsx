import type { InputHTMLAttributes, ReactNode } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: ReactNode;
}

export function Input({ label, ...rest }: InputProps) {
  if (!label) {
    return <input {...rest} />;
  }
  return (
    <label>
      <div style={{ fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>{label}</div>
      <input {...rest} />
    </label>
  );
}
