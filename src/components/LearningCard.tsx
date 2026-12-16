import { useState } from 'react';
import { BookOpen, Plus, Trash2 } from 'lucide-react';
import type { DateKey, LearningEntry } from '../types/daybook';
import { formatReadableDate } from '../lib/dates';

interface LearningCardProps {
  selectedDate: DateKey;
  logs: LearningEntry[];
  onAddLog: (minutesSpent: number, note: string) => void;
  onDeleteLog: (id: string) => void;
}

const TIME_OPTIONS = [15, 30, 45, 60, 90];

export function LearningCard({
  selectedDate,
  logs,
  onAddLog,
  onDeleteLog,
}: LearningCardProps) {
  const [minutes, setMinutes] = useState<number>(30);
  const [note, setNote] = useState('');
  const [viewScope, setViewScope] = useState<'all' | 'day'>('all');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    onAddLog(minutes, note.trim());
    setNote('');
  };

  const sortedLogs = [...logs]
    .filter((entry) => (viewScope === 'day' ? entry.date === selectedDate : true))
    .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)));

  return (
    <section id="learning-card" className="sheet-card col-7" aria-labelledby="learning-heading">
      <div className="sheet-header">
        <div className="sheet-title-group">
          <span className="sheet-icon" aria-hidden="true">
            <BookOpen size={18} />
          </span>
          <div>
            <h2 id="learning-heading" className="sheet-title">Hobby & skill learning log</h2>
            <p className="sheet-meta">
              Open-ended tinkering, making, and curiosity
            </p>
          </div>
        </div>

        <div className="pill-group" role="group" aria-label="Filter learning log">
          <button
            type="button"
            className={`pill ${viewScope === 'all' ? 'pill--active' : ''}`}
            onClick={() => setViewScope('all')}
          >
            All logs ({logs.length})
          </button>
          <button
            type="button"
            className={`pill ${viewScope === 'day' ? 'pill--active' : ''}`}
            onClick={() => setViewScope('day')}
          >
            This day
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div className="pill-group" role="group" aria-label="Time spent">
          {TIME_OPTIONS.map((mins) => (
            <button
              key={mins}
              type="button"
              className={`pill mono ${minutes === mins ? 'pill--active' : ''}`}
              onClick={() => setMinutes(mins)}
              aria-pressed={minutes === mins}
            >
              {mins === 90 ? '90m+' : `${mins}m`}
            </button>
          ))}
        </div>

        <div className="form-row">
          <input
            className="input"
            type="text"
            placeholder="What did I learn or make today?"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            style={{ flex: '1 1 240px' }}
          />
          <button type="submit" className="btn btn--primary btn--sm">
            <Plus size={15} />
            <span>Log entry</span>
          </button>
        </div>
      </form>

      {sortedLogs.length === 0 ? (
        <p className="empty-note">
          {viewScope === 'day'
            ? 'No learning entries on this day yet.'
            : 'No hobby or learning entries yet. Log your first experiment above.'}
        </p>
      ) : (
        <div className="log-scroll">
          {sortedLogs.map((entry) => (
            <article key={entry.id} className="log-entry">
              <div className="log-entry-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span className="tag tag--pear mono">{entry.minutesSpent}m</span>
                  <span>{formatReadableDate(entry.date)}</span>
                </div>
                <button
                  type="button"
                  className="btn btn--ghost btn-icon--sm"
                  onClick={() => onDeleteLog(entry.id)}
                  aria-label="Delete learning entry"
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <p>{entry.note}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
