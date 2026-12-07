'use client';

import React, { useEffect, useState } from 'react';

export interface WhatsAppFieldOption {
  key: string;
  label: string;
  description?: string;
}

interface WhatsAppFieldSelectModalProps {
  isOpen: boolean;
  title?: string;
  subtitle?: string;
  fields: WhatsAppFieldOption[];
  storageKey?: string;
  confirmLabel?: string;
  onClose: () => void;
  onConfirm: (selectedFields: string[]) => void;
}

export default function WhatsAppFieldSelectModal({
  isOpen,
  title = 'Select WhatsApp Report Fields',
  subtitle = 'Choose which fields to include in the generated WhatsApp report/message.',
  fields,
  storageKey,
  confirmLabel = 'Generate / Export',
  onClose,
  onConfirm,
}: WhatsAppFieldSelectModalProps) {
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    const allKeys = fields.map((f) => f.key);
    if (storageKey && typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const valid = parsed.filter((k) => allKeys.includes(k));
            if (valid.length > 0) {
              setSelected(valid);
              return;
            }
          }
        }
      } catch (_) {}
    }
    setSelected(allKeys);
  }, [isOpen, fields, storageKey]);

  if (!isOpen) return null;

  const allSelected = fields.length > 0 && selected.length === fields.length;

  const toggleField = (key: string) => {
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleToggleAll = () => {
    if (allSelected) {
      setSelected([]);
    } else {
      setSelected(fields.map((f) => f.key));
    }
  };

  const handleConfirm = () => {
    if (selected.length === 0) return;
    if (storageKey && typeof window !== 'undefined') {
      try {
        localStorage.setItem(storageKey, JSON.stringify(selected));
      } catch (_) {}
    }
    onConfirm(selected);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        background: 'rgba(0, 0, 0, 0.65)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '460px',
          maxHeight: '85vh',
          background: 'var(--surface, #111827)',
          border: '1px solid var(--border-light, rgba(255,255,255,0.12))',
          borderRadius: 'var(--radius-lg, 14px)',
          boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          color: 'var(--text, #f8fafc)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border-light, rgba(255,255,255,0.1))',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '12px',
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: 'var(--text)' }}>
              {title}
            </h3>
            {subtitle && (
              <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              fontSize: '18px',
              cursor: 'pointer',
              lineHeight: 1,
              padding: '2px 6px',
            }}
          >
            ✕
          </button>
        </div>

        {/* Select All Bar */}
        <div
          style={{
            padding: '10px 20px',
            background: 'var(--bg-soft, rgba(255,255,255,0.03))',
            borderBottom: '1px solid var(--border-light, rgba(255,255,255,0.08))',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)' }}>
            {selected.length} / {fields.length} fields selected
          </span>
          <button
            type="button"
            onClick={handleToggleAll}
            style={{
              padding: '5px 12px',
              fontSize: '11.5px',
              fontWeight: 700,
              borderRadius: 'var(--radius-sm, 6px)',
              border: '1px solid rgba(16, 185, 129, 0.4)',
              background: allSelected ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.15)',
              color: allSelected ? '#ef4444' : '#10b981',
              cursor: 'pointer',
            }}
          >
            {allSelected ? 'Deselect All' : 'Select All'}
          </button>
        </div>

        {/* Field Checkboxes */}
        <div
          style={{
            padding: '12px 20px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          {fields.map((field) => {
            const isChecked = selected.includes(field.key);
            return (
              <label
                key={field.key}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                  padding: '9px 12px',
                  borderRadius: 'var(--radius-sm, 8px)',
                  border: isChecked
                    ? '1px solid rgba(16, 185, 129, 0.45)'
                    : '1px solid var(--border-light, rgba(255,255,255,0.1))',
                  background: isChecked
                    ? 'rgba(16, 185, 129, 0.08)'
                    : 'var(--bg-soft, rgba(255,255,255,0.02))',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleField(field.key)}
                  style={{
                    marginTop: '2px',
                    width: '15px',
                    height: '15px',
                    accentColor: '#10b981',
                    cursor: 'pointer',
                  }}
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text)' }}>
                    {field.label}
                  </span>
                  {field.description && (
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      {field.description}
                    </span>
                  )}
                </div>
              </label>
            );
          })}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '14px 20px',
            borderTop: '1px solid var(--border-light, rgba(255,255,255,0.1))',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '10px',
          }}
        >
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            style={{ fontSize: '12px', fontWeight: 700, padding: '7px 14px' }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={selected.length === 0}
            onClick={handleConfirm}
            style={{
              fontSize: '12px',
              fontWeight: 700,
              padding: '7px 16px',
              background:
                selected.length === 0
                  ? 'rgba(100,116,139,0.3)'
                  : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              borderColor: 'transparent',
              color: '#ffffff',
              cursor: selected.length === 0 ? 'not-allowed' : 'pointer',
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
