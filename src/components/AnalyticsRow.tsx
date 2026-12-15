import { useMemo, useState } from 'react';
import type { DateKey, DaybookStore } from '../types/daybook';
import { formatReadableDate, getHeatmapGrid, getTodayKey } from '../lib/dates';
import { computeStreaks, getDayActivityScore } from '../lib/storage';

interface AnalyticsRowProps {
  store: DaybookStore;
  selectedDate: DateKey;
  onSelectDate: (date: DateKey) => void;
}

export function AnalyticsRow({ store, selectedDate, onSelectDate }: AnalyticsRowProps) {
  const todayKey = getTodayKey();
  const streaks = useMemo(() => computeStreaks(store), [store]);
  const { weeks, monthLabels } = useMemo(() => getHeatmapGrid(todayKey, 52), [todayKey]);

  const [hoveredDate, setHoveredDate] = useState<DateKey | null>(null);
  const inspectedDate = hoveredDate ?? selectedDate;
  const inspectedInfo = getDayActivityScore(store, inspectedDate);

  return (
    <section className="analytics-row" aria-label="Progress, streaks, and yearly activity">
      <div className="stat-tile">
        <div className="stat-unit">Daily check-in streak</div>
        <div className="stat-figure">
          {streaks.checkInStreak} <span className="stat-unit">days</span>
        </div>
      </div>

      <div className="stat-tile">
        <div className="stat-unit">Workout streak</div>
        <div className="stat-figure">
          {streaks.workoutStreak} <span className="stat-unit">days</span>
        </div>
      </div>

      <div className="stat-tile">
        <div className="stat-unit">Learning streak</div>
        <div className="stat-figure">
          {streaks.learningStreak} <span className="stat-unit">days</span>
        </div>
      </div>

      <div className="heatmap-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>Yearly activity</span>
          <span className="sheet-meta">
            {formatReadableDate(inspectedDate)} · {inspectedInfo.summary.join(', ')}
          </span>
        </div>

        <div className="heatmap-scroll">
          <div style={{ display: 'inline-block', minWidth: 'max-content' }}>
            <div className="heatmap-months" aria-hidden="true">
              {monthLabels.map((m) => (
                <span
                  key={`${m.col}-${m.label}`}
                  className="heatmap-month-label"
                  style={{ left: `${m.col * 14}px` }}
                >
                  {m.label}
                </span>
              ))}
            </div>
            <div className="heatmap-grid" role="grid" aria-label="Yearly contribution heatmap">
              {weeks.map((col, wIdx) => (
                <div key={wIdx} className="heatmap-col" role="row">
                  {col.map((dateKey, rIdx) => {
                    if (!dateKey) {
                      return <span key={`empty-${wIdx}-${rIdx}`} className="heatmap-cell heatmap-cell--empty" />;
                    }
                    const score = getDayActivityScore(store, dateKey);
                    const isSelected = dateKey === selectedDate;
                    const levelClass = score.level > 0 ? `heatmap-cell--l${score.level}` : '';
                    return (
                      <button
                        key={dateKey}
                        type="button"
                        className={`heatmap-cell ${levelClass} ${isSelected ? 'heatmap-cell--selected' : ''}`}
                        onClick={() => onSelectDate(dateKey)}
                        onMouseEnter={() => setHoveredDate(dateKey)}
                        onMouseLeave={() => setHoveredDate(null)}
                        onFocus={() => setHoveredDate(dateKey)}
                        aria-label={`${formatReadableDate(dateKey)}: ${score.summary.join(', ')}`}
                        title={`${formatReadableDate(dateKey)} — ${score.summary.join(', ')}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="heatmap-footer">
          <span>Click any square to view or edit that day</span>
          <div className="heatmap-legend" aria-hidden="true">
            <span>Less</span>
            <span className="heatmap-cell" />
            <span className="heatmap-cell heatmap-cell--l1" />
            <span className="heatmap-cell heatmap-cell--l2" />
            <span className="heatmap-cell heatmap-cell--l3" />
            <span className="heatmap-cell heatmap-cell--l4" />
            <span>More</span>
          </div>
        </div>
      </div>
    </section>
  );
}
