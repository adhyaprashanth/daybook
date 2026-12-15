import { Moon } from 'lucide-react';
import type { SleepEntry, SleepQuality } from '../types/daybook';

interface SleepCardProps {
  sleep: SleepEntry;
  onChange: (next: SleepEntry) => void;
}

const QUALITY_OPTIONS: { value: SleepQuality; activeClass: string }[] = [
  { value: 'Deep', activeClass: 'pill--mint' },
  { value: 'Good', activeClass: 'pill--pear' },
  { value: 'Restless', activeClass: 'pill--coral' },
];

export function computeSleepDuration(bedtime: string, wakeTime: string): {
  minutes: number;
  label: string;
  pctOfEightHours: number;
} {
  const [bh, bm] = bedtime.split(':').map(Number);
  const [wh, wm] = wakeTime.split(':').map(Number);

  if (!Number.isFinite(bh) || !Number.isFinite(bm) || !Number.isFinite(wh) || !Number.isFinite(wm)) {
    return { minutes: 0, label: '0h 00m', pctOfEightHours: 0 };
  }

  let start = bh * 60 + bm;
  let end = wh * 60 + wm;
  if (end <= start) {
    end += 24 * 60;
  }
  const minutes = end - start;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const pctOfEightHours = Math.min(100, Math.round((minutes / 480) * 100));

  return {
    minutes,
    label: `${hrs}h ${String(mins).padStart(2, '0')}m`,
    pctOfEightHours,
  };
}

export function SleepCard({ sleep, onChange }: SleepCardProps) {
  const duration = computeSleepDuration(sleep.bedtime, sleep.wakeTime);

  const handleQuality = (q: SleepQuality) => {
    onChange({
      ...sleep,
      quality: sleep.quality === q ? null : q,
    });
  };

  return (
    <section id="sleep-card" className="sheet-card col-6" aria-labelledby="sleep-heading">
      <div className="sheet-header">
        <div className="sheet-title-group">
          <span className="sheet-icon" aria-hidden="true">
            <Moon size={18} />
          </span>
          <div>
            <h2 id="sleep-heading" className="sheet-title">Sleep time</h2>
            <p className="sheet-meta">
              {duration.label} logged
              {sleep.quality ? ` · ${sleep.quality}` : ''}
            </p>
          </div>
        </div>
        <span className="tag tag--mint mono">{duration.label}</span>
      </div>

      <div
        className="habit-progress-bar"
        role="progressbar"
        aria-valuenow={duration.pctOfEightHours}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Sleep duration toward 8 hour target"
      >
        <div
          className="habit-progress-fill"
          style={{ transform: `scaleX(${duration.pctOfEightHours / 100})` }}
        />
      </div>

      <div className="form-grid-2">
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span className="sheet-meta">Bedtime</span>
          <input
            className="input mono"
            type="time"
            value={sleep.bedtime}
            onChange={(e) => onChange({ ...sleep, bedtime: e.target.value })}
          />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span className="sheet-meta">Wake-up time</span>
          <input
            className="input mono"
            type="time"
            value={sleep.wakeTime}
            onChange={(e) => onChange({ ...sleep, wakeTime: e.target.value })}
          />
        </label>
      </div>

      <div className="pill-group" role="group" aria-label="Sleep quality">
        {QUALITY_OPTIONS.map((opt) => {
          const active = sleep.quality === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              className={`pill ${active ? opt.activeClass : ''}`}
              onClick={() => handleQuality(opt.value)}
              aria-pressed={active}
            >
              {opt.value}
            </button>
          );
        })}
      </div>

      <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <span className="sheet-meta">Sleep note (optional)</span>
        <input
          className="input"
          type="text"
          placeholder="e.g., No screens after 10:30pm"
          value={sleep.note}
          onChange={(e) => onChange({ ...sleep, note: e.target.value })}
        />
      </label>
    </section>
  );
}
