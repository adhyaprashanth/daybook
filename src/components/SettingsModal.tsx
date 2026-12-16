import { useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Cloud, Copy, Download, LogOut, RefreshCw, RotateCcw, Upload, X } from 'lucide-react';
import type { DaybookStore } from '../types/daybook';
import { validateImportedStore } from '../lib/storage';
import { getTodayKey } from '../lib/dates';
import { supabase, TRACKER_SCHEMA_SQL, type CloudSyncState } from '../lib/supabase';

interface SettingsModalProps {
  store: DaybookStore;
  cloudUser: User | null;
  cloudState: CloudSyncState;
  cloudError: string | null;
  onSyncNow: () => Promise<void>;
  onPullCloud: () => Promise<void>;
  onClose: () => void;
  onImportStore: (next: DaybookStore) => void;
  onResetSample: () => void;
  onRestoreHabit: (habitId: string) => void;
}

export function SettingsModal({
  store,
  cloudUser,
  cloudState,
  cloudError,
  onSyncNow,
  onPullCloud,
  onClose,
  onImportStore,
  onResetSample,
  onRestoreHabit,
}: SettingsModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const archivedHabits = store.habits.filter((h) => h.archived);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !email.trim() || !password) return;
    setAuthBusy(true);
    setStatusMsg(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setAuthBusy(false);
    if (error) setStatusMsg(error.message);
    else setStatusMsg('Signed in. Syncing with Supabase...');
  };

  const handleSignUp = async () => {
    if (!supabase || !email.trim() || password.length < 6) {
      setStatusMsg('Enter a valid email and password (at least 6 characters) to create an account.');
      return;
    }
    setAuthBusy(true);
    setStatusMsg(null);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });
    setAuthBusy(false);
    if (error) {
      setStatusMsg(error.message);
    } else if (data.session) {
      setStatusMsg('Account created and signed in.');
    } else {
      setStatusMsg('Check your email inbox to confirm your account, then sign in.');
    }
  };

  const handleMagicLink = async () => {
    if (!supabase || !email.trim()) {
      setStatusMsg('Enter your email first to receive a magic sign-in link.');
      return;
    }
    setAuthBusy(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    });
    setAuthBusy(false);
    setStatusMsg(error ? error.message : 'Magic link sent! Open it on this device to finish signing in.');
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setStatusMsg('Signed out. Local browser storage remains intact.');
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(TRACKER_SCHEMA_SQL);
      setStatusMsg('SQL copied! Paste it in Supabase Dashboard → SQL Editor → Run.');
    } catch {
      setStatusMsg('Copy failed; select the SQL text manually.');
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tracker-backup-${getTodayKey()}.json`;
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
        setStatusMsg('Invalid backup JSON format. No changes were applied.');
        return;
      }
      onImportStore({ ...parsed, currencySymbol: '₹' });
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
            <p className="sheet-meta">
              Saves locally immediately; sign in below to sync across devices via Supabase.
            </p>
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

        {/* Cloud Sync (Supabase) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <h3 style={{ fontSize: 'var(--text-md)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Cloud size={16} aria-hidden="true" />
              <span>Supabase Cloud Sync</span>
            </h3>
            {cloudUser && (
              <span className={`tag ${cloudState === 'synced' ? 'tag--mint' : cloudState === 'syncing' ? 'tag--pear' : ''}`}>
                {cloudState === 'synced'
                  ? 'Synced'
                  : cloudState === 'syncing'
                    ? 'Syncing...'
                    : cloudState === 'schema-missing'
                      ? 'Table setup needed'
                      : cloudState === 'error'
                        ? 'Sync error'
                        : 'Connected'}
              </span>
            )}
          </div>

          {!supabase ? (
            <p className="sheet-meta">
              Supabase environment variables are not configured in this build. Local browser storage is active.
            </p>
          ) : cloudUser ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <p className="sheet-meta">
                Signed in as <strong>{cloudUser.email}</strong>
              </p>

              {cloudError && cloudState !== 'schema-missing' && (
                <p className="inline-alert">{cloudError}</p>
              )}

              {cloudState === 'schema-missing' && (
                <div className="log-entry" style={{ gap: '8px' }}>
                  <p className="sheet-meta">
                    Run this SQL once in your <strong>Supabase Dashboard → SQL Editor</strong> to create the table:
                  </p>
                  <pre
                    className="mono"
                    style={{
                      fontSize: '0.72rem',
                      whiteSpace: 'pre-wrap',
                      margin: 0,
                      padding: '8px',
                      borderRadius: '8px',
                      background: 'var(--color-paper-2)',
                      overflowX: 'auto',
                    }}
                  >
                    {TRACKER_SCHEMA_SQL}
                  </pre>
                  <div className="form-row">
                    <button type="button" className="btn btn--sm btn--primary" onClick={handleCopySql}>
                      <Copy size={14} />
                      <span>Copy SQL</span>
                    </button>
                    <button type="button" className="btn btn--sm" onClick={onSyncNow}>
                      <RefreshCw size={14} />
                      <span>Retry sync</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="form-row">
                <button type="button" className="btn btn--sm btn--primary" onClick={onSyncNow}>
                  <RefreshCw size={14} />
                  <span>Push local → Cloud</span>
                </button>
                <button type="button" className="btn btn--sm" onClick={onPullCloud}>
                  <Download size={14} />
                  <span>Pull Cloud → Device</span>
                </button>
                <button type="button" className="btn btn--sm btn--ghost" onClick={handleSignOut}>
                  <LogOut size={14} />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSignIn} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div className="form-grid-2">
                <input
                  className="input"
                  type="email"
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <input
                  className="input"
                  type="password"
                  placeholder="Password (6+ chars)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div className="form-row">
                <button type="submit" className="btn btn--sm btn--primary" disabled={authBusy}>
                  <span>Sign in</span>
                </button>
                <button type="button" className="btn btn--sm" onClick={handleSignUp} disabled={authBusy}>
                  <span>Create account</span>
                </button>
                <button type="button" className="btn btn--sm btn--ghost" onClick={handleMagicLink} disabled={authBusy}>
                  <span>Email magic link</span>
                </button>
              </div>
            </form>
          )}
        </div>

        <hr className="divider" />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <h3 style={{ fontSize: 'var(--text-md)' }}>JSON Export & Import</h3>
          <p className="sheet-meta">
            Download a portable JSON snapshot of your habits, workouts, sleep, learning logs, tasks, expenses, and media shelf—or restore from a previous backup.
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
