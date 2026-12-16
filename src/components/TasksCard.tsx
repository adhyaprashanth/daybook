import { useState } from 'react';
import { ArrowUpRight, Check, ListTodo, Plus, Trash2 } from 'lucide-react';
import type { TaskItem } from '../types/daybook';

interface TasksCardProps {
  top3: TaskItem[];
  brainDump: TaskItem[];
  onAddTop3: (title: string) => void;
  onToggleTop3: (id: string) => void;
  onDeleteTop3: (id: string) => void;
  onAddBrainDump: (title: string) => void;
  onToggleBrainDump: (id: string) => void;
  onDeleteBrainDump: (id: string) => void;
  onPromoteToTop3: (id: string) => boolean;
}

export function TasksCard({
  top3,
  brainDump,
  onAddTop3,
  onToggleTop3,
  onDeleteTop3,
  onAddBrainDump,
  onToggleBrainDump,
  onDeleteBrainDump,
  onPromoteToTop3,
}: TasksCardProps) {
  const [topInput, setTopInput] = useState('');
  const [dumpInput, setDumpInput] = useState('');
  const [promoteNotice, setPromoteNotice] = useState<string | null>(null);

  const isTop3Full = top3.length >= 3;

  const handleAddTop3 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topInput.trim() || isTop3Full) return;
    onAddTop3(topInput.trim());
    setTopInput('');
    setPromoteNotice(null);
  };

  const handleAddDump = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dumpInput.trim()) return;
    onAddBrainDump(dumpInput.trim());
    setDumpInput('');
  };

  const handlePromote = (id: string) => {
    const ok = onPromoteToTop3(id);
    if (!ok) {
      setPromoteNotice('Today’s Top 3 is full (3/3). Complete or remove one slot first.');
    } else {
      setPromoteNotice(null);
    }
  };

  return (
    <section id="tasks-card" className="sheet-card col-5" aria-labelledby="tasks-heading">
      <div className="sheet-header">
        <div className="sheet-title-group">
          <span className="sheet-icon" aria-hidden="true">
            <ListTodo size={18} />
          </span>
          <div>
            <h2 id="tasks-heading" className="sheet-title">Tasks & backlog</h2>
            <p className="sheet-meta">
              Today’s Top 3 ({top3.length}/3) · Backlog ({brainDump.length})
            </p>
          </div>
        </div>
      </div>

      {/* Today's Top 3 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h3 style={{ fontSize: 'var(--text-md)' }}>Today’s Top 3</h3>
          <span className="tag tag--mint mono">{top3.filter((t) => t.completed).length}/3 done</span>
        </div>

        <form onSubmit={handleAddTop3} className="form-row">
          <input
            className="input"
            type="text"
            placeholder={isTop3Full ? 'Top 3 slots full for today' : 'Add a priority task...'}
            value={topInput}
            onChange={(e) => setTopInput(e.target.value)}
            disabled={isTop3Full}
            style={{ flex: '1 1 180px' }}
          />
          <button
            type="submit"
            className="btn btn--primary btn--sm"
            disabled={isTop3Full}
          >
            <Plus size={15} />
            <span>Add</span>
          </button>
        </form>

        {top3.length === 0 ? (
          <p className="empty-note">Pick up to 3 priorities for this day—or promote from below.</p>
        ) : (
          <div className="item-list">
            {top3.map((task) => (
              <div
                key={task.id}
                className={`habit-row ${task.completed ? 'habit-row--done' : ''}`}
              >
                <button
                  type="button"
                  className="habit-toggle-btn"
                  onClick={() => onToggleTop3(task.id)}
                  aria-pressed={task.completed}
                >
                  <span className={`check-box ${task.completed ? 'check-box--checked' : ''}`}>
                    {task.completed && <Check size={15} strokeWidth={2.5} />}
                  </span>
                  <span className={`habit-name ${task.completed ? 'strike' : ''}`}>
                    {task.title}
                  </span>
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn-icon--sm"
                  onClick={() => {
                    onDeleteTop3(task.id);
                    setPromoteNotice(null);
                  }}
                  aria-label={`Remove ${task.title}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <hr className="divider" />

      {/* Backlog */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <h3 style={{ fontSize: 'var(--text-md)' }}>Backlog</h3>

        {promoteNotice && (
          <p className="inline-alert" role="status">
            {promoteNotice}
          </p>
        )}

        <form onSubmit={handleAddDump} className="form-row">
          <input
            className="input"
            type="text"
            placeholder="Quick-capture a backlog task or reminder..."
            value={dumpInput}
            onChange={(e) => setDumpInput(e.target.value)}
            style={{ flex: '1 1 180px' }}
          />
          <button type="submit" className="btn btn--sm">
            <Plus size={15} />
            <span>Add</span>
          </button>
        </form>

        {brainDump.length === 0 ? (
          <p className="empty-note">Backlog is clear.</p>
        ) : (
          <div className="log-scroll">
            {brainDump.map((item) => (
              <div key={item.id} className="habit-row">
                <button
                  type="button"
                  className="habit-toggle-btn"
                  onClick={() => onToggleBrainDump(item.id)}
                  aria-pressed={item.completed}
                >
                  <span className={`check-box ${item.completed ? 'check-box--checked' : ''}`}>
                    {item.completed && <Check size={15} strokeWidth={2.5} />}
                  </span>
                  <span className={`habit-name ${item.completed ? 'strike' : ''}`}>
                    {item.title}
                  </span>
                </button>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => handlePromote(item.id)}
                    title="Promote to Today’s Top 3"
                    aria-label={`Promote ${item.title} to Today's Top 3`}
                    style={{ minHeight: '32px', padding: '0 8px' }}
                  >
                    <ArrowUpRight size={14} />
                    <span>Top 3</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn-icon--sm"
                    onClick={() => onDeleteBrainDump(item.id)}
                    aria-label={`Delete ${item.title}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
