import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal.jsx';

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Confirmer l’action',
  description,
  confirmLabel = 'Confirmer',
  loading = false,
  danger = false,
}) {
  return (
    <Modal
      open={open}
      onClose={loading ? () => {} : onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button type="button" className="btn-secondary text-xs" onClick={onClose} disabled={loading}>
            Annuler
          </button>
          <button
            type="button"
            className={danger ? 'btn-danger text-xs' : 'btn-primary text-xs'}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? 'Traitement…' : confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex gap-3">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${danger ? 'bg-danger/12 text-danger' : 'bg-primary/12 text-primary'}`}>
          <AlertTriangle size={20} />
        </span>
        <p className="text-sm leading-relaxed text-muted">
          {description || 'Cette action est irréversible. Voulez-vous continuer ?'}
        </p>
      </div>
    </Modal>
  );
}
