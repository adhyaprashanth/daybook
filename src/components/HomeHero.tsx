import { ArrowDown, Moon } from 'lucide-react';
import type { DateKey, DayRecord } from '../types/daybook';
import { formatReadableDate } from '../lib/dates';
import { computeSleepDuration } from './SleepCard';

interface HomeHeroProps {
  currentDay: DayRecord;
  selectedDate: DateKey;
  onJumpToLedger: () => void;
  onJumpToSleep: () => void;
}

export function HomeHero({
  currentDay,
  selectedDate,
  onJumpToLedger,
  onJumpToSleep,
}: HomeHeroProps) {
  const sleepDuration = computeSleepDuration(currentDay.sleep.bedtime, currentDay.sleep.wakeTime);

  return (
    <section className="hero-stage" aria-label="Daybook overview">
      <div className="hero-lake-center">
        <p className="hero-kicker mono">{formatReadableDate(selectedDate)}</p>
        <h1 className="hero-headline-serif">
          Flow through your day, all year.
        </h1>

        <div className="hero-actions-center">
          <button
            type="button"
            className="btn-shizuka"
            onClick={onJumpToLedger}
          >
            <span>Open daily ledger</span>
            <ArrowDown size={16} />
          </button>
          <button
            type="button"
            className="btn-shizuka-ghost"
            onClick={onJumpToSleep}
          >
            <Moon size={16} />
            <span>Log sleep ({sleepDuration.label})</span>
          </button>
        </div>
      </div>
    </section>
  );
}
