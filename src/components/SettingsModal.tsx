import { useRef, useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import type { DaybookStore } from '../types/daybook';
import { validateImportedStore } from '../lib/storage';
import { getTodayKey } from '../lib/dates';

interface SettingsModalProps {
  store: DaybookStore;
  onClose: () => void;
  onImportStore: (next: DaybookStore) => void;
  onResetSample: () => void;
  onRestoreHabit: (habitId: string) => void;
  onChangeCurrency: (symbol: string) => void;
}

const CURRENCIES = ['$', '€', '£', '₹', '¥'];

export function SettingsModal({
  store,
  onClose,
  onImportStore,
  onResetSample,
  onRestoreHabit,
  onChangeCurrency,
}: SettingsModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const archivedHabits = store.habits.filter((h) => h.archived);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daybook-backup-${getTodayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Backup JSON downloaded.');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!validateImportedStore(parsed)) {
        setStatusMsg('Invalid Daybook JSON format. No changes were applied.');
        return;
      }
      onImportStore(parsed);
      setStatusMsg('Data restored from JSON backup.');
    } catch {
      setStatusMsg('Could not parse that JSON file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="sheet-header">
          <div>
            <h2 id="settings-title" className="sheet-title">Settings & backup</h2>
            <p className="sheet-meta">All data saves automatically to this browser’s localStorage.</p>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn-icon"
            onClick={onClose}
            aria-label="Close settings"
          >
            <X size={18} />
          </button>
        </div>

        {statusMsg && (
          <p className="inline-alert" role="status">
            {statusMsg}
          </p>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <h3 style={{ fontSize: 'var(--text-md)' }}>JSON Export & Import</h3>
          <p className="sheet-meta">
            Download a portable JSON snapshot of your habits, workouts, learning logs, tasks, expenses, and media shelf—or restore from a previous backup.
          </p>
          <div className="form-row">
            <button type="button" className="btn btn--primary" onClick={handleExport}>
              <Download size={16} />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={16} />
              <span>Import JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="visually-hidden"
            />
          </div>
        </div>

        <hr className="divider" />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <h3 style={{ fontSize: 'var(--text-md)' }}>Currency symbol</h3>
          <div className="pill-group" role="group" aria-label="Currency symbol">
            {CURRENCIES.map((sym) => (
              <button
                key={sym}
                type="button"
                className={`pill mono ${store.currencySymbol === sym ? 'pill--active' : ''}`}
                onClick={() => onChangeCurrency(sym)}
              >
                {sym}
              </button>
            ))}
          </div>
        </div>

        <hr className="divider" />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <h3 style={{ fontSize: 'var(--text-md)' }}>Archived habits ({archivedHabits.length})</h3>
          {archivedHabits.length === 0 ? (
            <p className="sheet-meta">No archived habits.</p>
          ) : (
            <div className="item-list">
              {archivedHabits.map((h) => (
                <div key={h.id} className="habit-row">
                  <span className="habit-name">
                    {h.name}
                    {h.target && <span className="habit-target">{h.target}</span>}
                  </span>
                  <button
                    type="button"
                    className="btn btn--sm btn--mint"
                    onClick={() => onRestoreHabit(h.id)}
                  >
                    Restore
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <hr className="divider" />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <span className="sheet-meta">Start fresh by clearing all saved entries?</span>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => {
              onResetSample();
              setStatusMsg('All data cleared.');
            }}
          >
            <RotateCcw size={14} />
            <span>Clear all data</span>
          </button>
        </div>
      </div>
    </div>
  );
}
