import type { ReactNode } from 'react';
import { Modal as BsModal } from 'react-bootstrap';

interface ModalProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  /** يمنع القفل بـ Esc أو بالضغط بره (مثلاً أثناء الحفظ) */
  locked?: boolean;
  wide?: boolean;
  xl?: boolean;
}

// Bootstrap Modal (react-bootstrap) بنفس الـ API القديم عشان باقي الكومبوننتس ماتتغيرش
export default function Modal({ title, subtitle, onClose, children, locked = false, wide = false, xl = false }: ModalProps) {
  return (
    <BsModal
      show
      onHide={onClose}
      centered
      scrollable
      size={xl ? 'xl' : wide ? 'lg' : undefined}
      backdrop={locked ? 'static' : true}
      keyboard={!locked}
      contentClassName="app-modal"
      aria-label={title}
    >
      <BsModal.Header closeButton={!locked}>
        <div>
          <BsModal.Title as="h2" className="h5 mb-0">
            {title}
          </BsModal.Title>
          {subtitle && <p className="muted small mb-0 mt-1">{subtitle}</p>}
        </div>
      </BsModal.Header>
      <BsModal.Body>{children}</BsModal.Body>
    </BsModal>
  );
}
