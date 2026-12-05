import { useRef, type ReactNode } from 'react';
import { useClickOutside } from '../../hooks/useClickOutside';
import { Button } from './Button';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function Modal({ open, title, onClose, children }: ModalProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  useClickOutside(panelRef, onClose);

  if (!open) return null;

  return (
    <div className="modal-backdrop">
      <div className="modal-panel" ref={panelRef}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>{title}</h3>
          <Button size="sm" type="button" onClick={onClose}>
            Close
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}
