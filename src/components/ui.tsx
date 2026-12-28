import React, { useEffect } from 'react';
import { Icon } from './Icon';
import { badgeClass, titleCase } from '../lib/format';

export function Badge({ value, children }: { value?: string | null; children?: React.ReactNode }) {
  return <span className={badgeClass(value)}>{children ?? titleCase(value)}</span>;
}

export function Alert({ kind = 'error', children, onClose }: { kind?: 'error' | 'success' | 'info' | 'warning'; children: React.ReactNode; onClose?: () => void }) {
  const cls = kind === 'error' ? 'alert alert-error' : kind === 'success' ? 'alert alert-success' : kind === 'warning' ? 'alert alert-warning' : 'alert alert-info';
  return (
    <div className={cls} role={kind === 'error' ? 'alert' : 'status'}>
      <Icon name={kind === 'success' ? 'check' : kind === 'error' ? 'alert' : 'bell'} size={18} />
      <div style={{ flex: 1 }}>{children}</div>
      {onClose && (
        <button className="icon-btn" onClick={onClose} aria-label="Dismiss">
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  );
}

export function Modal({ title, subtitle, onClose, children, footer, wide }: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={'modal' + (wide ? ' modal-wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-header">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close dialog"><Icon name="close" /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function StatCard({ label, value, sub, icon, tone = 'blue', role: ariaRole, 'aria-label': ariaLabel }: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  icon?: string;
  tone?: 'blue' | 'green' | 'amber' | 'red' | 'violet' | 'slate';
  role?: string;
  'aria-label'?: string;
}) {
  return (
    <div className="stat-card" role={ariaRole} aria-label={ariaLabel}>
      <div className={'stat-icon tone-' + tone}><Icon name={icon || 'dashboard'} size={22} /></div>
      <div style={{ minWidth: 0 }}>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {sub && <div className="stat-sub">{sub}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><Icon name="file" size={26} /></div>
      <strong>{title}</strong>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Loading({ label = 'Loading...' }: { label?: string }) {
  return <div className="loading"><span className="spinner" /> {label}</div>;
}

export function Toast({ message, kind = 'success', onClose }: { message: string; kind?: 'success' | 'error'; onClose?: () => void }) {
  if (!message) return null;
  return (
    <div className={'toast ' + (kind === 'error' ? 'toast-error' : 'toast-success')} role="status">
      <Icon name={kind === 'error' ? 'alert' : 'check'} size={16} />
      <span>{message}</span>
      {onClose && <button className="icon-btn" onClick={onClose} aria-label="Dismiss"><Icon name="close" size={14} /></button>}
    </div>
  );
}

interface ConfirmationDialogProps {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning';
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
  error?: string | null;
}

export function ConfirmationDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  onConfirm,
  onCancel,
  loading = false,
  error,
}: ConfirmationDialogProps) {
  return (
    <Modal title={title} onClose={onCancel}>
      <div className="confirm-dialog-body">
        <p className="confirm-dialog-message">{message}</p>
        {error && <div className="alert alert-error">{error}</div>}
        <div className="confirm-dialog-actions">
          <button
            className="btn btn-outline"
            onClick={onCancel}
            disabled={loading}
          >
            {cancelLabel}
          </button>
          <button
            className={variant === 'danger' ? 'btn btn-danger' : 'btn btn-outline text-warning'}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? 'Processing…' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
