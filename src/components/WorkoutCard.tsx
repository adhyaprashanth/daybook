import { Dumbbell } from 'lucide-react';
import type { WorkoutEntry, WorkoutStatus, WorkoutType } from '../types/daybook';

interface WorkoutCardProps {
  workout: WorkoutEntry;
  onChange: (next: WorkoutEntry) => void;
}

const STATUS_OPTIONS: { value: WorkoutStatus; label: string; activeClass: string }[] = [
  { value: 'completed', label: 'Completed', activeClass: 'pill--mint' },
  { value: 'rest', label: 'Rest Day', activeClass: 'pill--pear' },
  { value: 'missed', label: 'Missed', activeClass: 'pill--coral' },
];

const WORKOUT_TYPES: WorkoutType[] = ['Strength', 'Cardio', 'Mobility', 'Sport', 'Other'];

export function WorkoutCard({ workout, onChange }: WorkoutCardProps) {
  const handleStatus = (status: WorkoutStatus) => {
    const nextStatus = workout.status === status ? null : status;
    onChange({ ...workout, status: nextStatus });
  };

  return (
    <section id="workout-card" className="sheet-card col-6" aria-labelledby="workout-heading">
      <div className="sheet-header">
        <div className="sheet-title-group">
          <span className="sheet-icon" aria-hidden="true">
            <Dumbbell size={18} />
          </span>
          <div>
            <h2 id="workout-heading" className="sheet-title">Workout tracker</h2>
            <p className="sheet-meta">
              {workout.status === 'completed'
                ? `${workout.type} · ${workout.durationMinutes} min`
                : workout.status === 'rest'
                  ? 'Active recovery / rest day'
                  : workout.status === 'missed'
                    ? 'Marked missed'
                    : 'Not logged yet'}
            </p>
          </div>
        </div>
      </div>

      <div>
        <div className="pill-group" role="group" aria-label="Workout status">
          {STATUS_OPTIONS.map((opt) => {
            const active = workout.status === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                className={`pill ${active ? opt.activeClass : ''}`}
                onClick={() => handleStatus(opt.value)}
                aria-pressed={active}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="form-grid-2">
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span className="sheet-meta">Session type</span>
          <select
            className="select"
            value={workout.type}
            onChange={(e) => onChange({ ...workout, type: e.target.value as WorkoutType })}
          >
            {WORKOUT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span className="sheet-meta">Duration (min)</span>
          <input
            className="input mono"
            type="number"
            min={0}
            max={360}
            step={5}
            value={workout.durationMinutes}
            onChange={(e) =>
              onChange({
                ...workout,
                durationMinutes: Math.max(0, Number(e.target.value) || 0),
              })
            }
          />
        </label>
      </div>

      <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <span className="sheet-meta">Exercises, weights, or PRs</span>
        <textarea
          className="textarea"
          placeholder="e.g., Squats 4x6 @ 85kg, 5k tempo run..."
          value={workout.note}
          onChange={(e) => onChange({ ...workout, note: e.target.value })}
        />
      </label>
    </section>
  );
}
