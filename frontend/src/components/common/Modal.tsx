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
    <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: 'rgba(15, 23, 42, 0.45)' }}>
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content shadow" ref={panelRef}>
          <div className="modal-header">
            <h5 className="modal-title mb-0">{title}</h5>
            <Button size="sm" type="button" onClick={onClose}>
              <i className="bi bi-x-lg" />
            </Button>
          </div>
          <div className="modal-body">{children}</div>
        </div>
      </div>
    </div>
  );
}
