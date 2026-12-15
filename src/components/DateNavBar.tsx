import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import type { DateKey } from '../types/daybook';
import {
  addDays,
  formatReadableDate,
  formatShortDay,
  getRelativeDayLabel,
  getTodayKey,
} from '../lib/dates';

interface DateNavBarProps {
  selectedDate: DateKey;
  onSelectDate: (date: DateKey) => void;
}

export function DateNavBar({ selectedDate, onSelectDate }: DateNavBarProps) {
  const todayKey = getTodayKey();
  const relLabel = getRelativeDayLabel(selectedDate, todayKey);

  // 7-day strip ending at today (or centered if user jumped far back)
  const stripEnd = selectedDate > addDays(todayKey, -3) ? todayKey : addDays(selectedDate, 3);
  const stripDays = Array.from({ length: 7 }, (_, i) => addDays(stripEnd, i - 6));

  return (
    <nav className="date-bar" aria-label="Date navigation">
      <div className="date-nav-controls">
        <button
          type="button"
          className="btn btn--ghost btn-icon"
          onClick={() => onSelectDate(addDays(selectedDate, -1))}
          aria-label="Previous day"
          title="Previous day"
        >
          <ChevronLeft size={18} />
        </button>

        <span className="date-current-label">{formatReadableDate(selectedDate)}</span>
        {relLabel && <span className="date-badge">{relLabel}</span>}

        <button
          type="button"
          className="btn btn--ghost btn-icon"
          onClick={() => onSelectDate(addDays(selectedDate, 1))}
          aria-label="Next day"
          title="Next day"
        >
          <ChevronRight size={18} />
        </button>

        {selectedDate !== todayKey && (
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={() => onSelectDate(todayKey)}
          >
            Jump to Today
          </button>
        )}

        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            marginLeft: '4px',
          }}
        >
          <span className="visually-hidden">Pick a date</span>
          <Calendar size={16} aria-hidden="true" style={{ color: 'var(--color-muted)' }} />
          <input
            type="date"
            className="input mono"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) onSelectDate(e.target.value);
            }}
            style={{ width: 'auto', minHeight: '38px', padding: '4px 10px' }}
          />
        </label>
      </div>

      <div className="date-week-strip" role="group" aria-label="Quick 7-day strip">
        {stripDays.map((key) => {
          const { weekday, dayNum } = formatShortDay(key);
          const active = key === selectedDate;
          return (
            <button
              key={key}
              type="button"
              className={`day-chip ${active ? 'day-chip--active' : ''}`}
              onClick={() => onSelectDate(key)}
              aria-pressed={active}
            >
              <span className="day-chip-weekday">{weekday}</span>
              <span className="day-chip-num">{dayNum}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
