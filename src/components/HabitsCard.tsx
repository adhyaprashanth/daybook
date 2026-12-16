import { useState } from 'react';
import { Check, CheckSquare, Archive, Pencil, Plus, X } from 'lucide-react';
import type { HabitDefinition } from '../types/daybook';

interface HabitsCardProps {
  habits: HabitDefinition[];
  completedIds: string[];
  onToggleHabit: (habitId: string) => void;
  onAddHabit: (name: string, target: string) => void;
  onEditHabit: (habitId: string, name: string, target: string) => void;
  onArchiveHabit: (habitId: string) => void;
}

export function HabitsCard({
  habits,
  completedIds,
  onToggleHabit,
  onAddHabit,
  onEditHabit,
  onArchiveHabit,
}: HabitsCardProps) {
  const activeHabits = habits.filter((h) => !h.archived);
  const completedCount = activeHabits.filter((h) => completedIds.includes(h.id)).length;
  const pct = activeHabits.length > 0 ? Math.round((completedCount / activeHabits.length) * 100) : 0;

  const [newName, setNewName] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editTarget, setEditTarget] = useState('');

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddHabit(newName.trim(), newTarget.trim());
    setNewName('');
    setNewTarget('');
    setShowAdd(false);
  };

  const startEdit = (h: HabitDefinition) => {
    setEditingId(h.id);
    setEditName(h.name);
    setEditTarget(h.target ?? '');
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || !editName.trim()) return;
    onEditHabit(editingId, editName.trim(), editTarget.trim());
    setEditingId(null);
  };

  return (
    <section id="habits-card" className="sheet-card col-6" aria-labelledby="habits-heading">
      <div className="sheet-header">
        <div className="sheet-title-group">
          <span className="sheet-icon" aria-hidden="true">
            <CheckSquare size={18} />
          </span>
          <div>
            <h2 id="habits-heading" className="sheet-title">Daily habits & non-negotiables</h2>
            <p className="sheet-meta">
              {completedCount} of {activeHabits.length} done · {pct}%
            </p>
          </div>
        </div>
        <button
          type="button"
          className="btn btn--sm btn--ghost"
          onClick={() => setShowAdd((v) => !v)}
          aria-expanded={showAdd}
        >
          {showAdd ? <X size={15} /> : <Plus size={15} />}
          <span>{showAdd ? 'Cancel' : 'Add habit'}</span>
        </button>
      </div>

      <div
        className="habit-progress-bar"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Daily habit completion"
      >
        <div
          className="habit-progress-fill"
          style={{ transform: `scaleX(${pct / 100})` }}
        />
      </div>

      {showAdd && (
        <form onSubmit={handleAddSubmit} className="form-row">
          <input
            className="input"
            type="text"
            placeholder="Habit name (e.g., Stretch 10m)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            style={{ flex: '2 1 180px' }}
            autoFocus
          />
          <input
            className="input"
            type="text"
            placeholder="Target (optional)"
            value={newTarget}
            onChange={(e) => setNewTarget(e.target.value)}
            style={{ flex: '1 1 110px' }}
          />
          <button type="submit" className="btn btn--primary btn--sm">
            Save
          </button>
        </form>
      )}

      {activeHabits.length === 0 ? (
        <p className="empty-note">No active habits yet. Add one above to start tracking.</p>
      ) : (
        <div className="item-list">
          {activeHabits.map((habit) => {
            const checked = completedIds.includes(habit.id);
            const isEditing = editingId === habit.id;

            if (isEditing) {
              return (
                <form key={habit.id} onSubmit={saveEdit} className="habit-row">
                  <input
                    className="input"
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    aria-label="Edit habit name"
                    style={{ flex: '2 1 140px' }}
                    autoFocus
                  />
                  <input
                    className="input"
                    type="text"
                    value={editTarget}
                    onChange={(e) => setEditTarget(e.target.value)}
                    placeholder="Target"
                    aria-label="Edit habit target"
                    style={{ flex: '1 1 90px' }}
                  />
                  <button type="submit" className="btn btn--primary btn--sm">
                    Save
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn-icon--sm"
                    onClick={() => setEditingId(null)}
                    aria-label="Cancel editing"
                  >
                    <X size={14} />
                  </button>
                </form>
              );
            }

            return (
              <div
                key={habit.id}
                className={`habit-row ${checked ? 'habit-row--done' : ''}`}
              >
                <button
                  type="button"
                  className="habit-toggle-btn"
                  onClick={() => onToggleHabit(habit.id)}
                  aria-pressed={checked}
                >
                  <span className={`check-box ${checked ? 'check-box--checked' : ''}`}>
                    {checked && <Check size={15} strokeWidth={2.5} />}
                  </span>
                  <span className="habit-name">
                    {habit.name}
                    {habit.target && <span className="habit-target">{habit.target}</span>}
                  </span>
                </button>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn btn--ghost btn-icon--sm"
                    onClick={() => startEdit(habit)}
                    aria-label={`Edit ${habit.name}`}
                    title="Edit habit"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn-icon--sm"
                    onClick={() => onArchiveHabit(habit.id)}
                    aria-label={`Archive ${habit.name}`}
                    title="Archive habit"
                  >
                    <Archive size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
