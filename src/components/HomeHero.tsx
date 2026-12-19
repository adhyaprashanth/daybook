import { ArrowDown } from 'lucide-react';
import type { DateKey } from '../types/daybook';
import { formatReadableDate } from '../lib/dates';
import type { PondTheme } from './WaterBackdrop';

interface HomeHeroProps {
  selectedDate: DateKey;
  pondTheme: PondTheme;
  onJumpToLedger: () => void;
  onTogglePondTheme: () => void;
}

export function HomeHero({
  selectedDate,
  pondTheme,
  onJumpToLedger,
  onTogglePondTheme,
}: HomeHeroProps) {
  const orbAriaLabel =
    pondTheme === 'day'
      ? 'Tap sun reflection for night mode'
      : 'Tap moon reflection for day mode';

  return (
    <section className="hero-stage" aria-label="Tracker overview">
      <button
        type="button"
        className="pond-orb-hint"
        onClick={onTogglePondTheme}
        title={orbAriaLabel}
        aria-label={orbAriaLabel}
      >
        tap
      </button>

      <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute', pointerEvents: 'none' }}>
        <defs>
          <filter id="water-submerge" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.014 0.028"
              numOctaves="2"
              seed="3"
              result="noise"
            >
              <animate
                attributeName="baseFrequency"
                dur="9s"
                values="0.014 0.028;0.018 0.022;0.014 0.028"
                repeatCount="indefinite"
              />
            </feTurbulence>
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="1.8"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <div
        className="hero-lake-center"
        onCopy={(e) => e.preventDefault()}
        onDoubleClick={(e) => e.preventDefault()}
        onMouseDown={(e) => e.preventDefault()}
      >
        <p className="hero-kicker mono">{formatReadableDate(selectedDate)}</p>
        <h1 className="hero-headline-serif">
          Flow through your day, all year.
        </h1>
      </div>

      <button
        type="button"
        className="hero-scroll-cue"
        onClick={onJumpToLedger}
        aria-label="Scroll to daily ledger"
      >
        <span className="hero-scroll-label">SCROLL</span>
        <ArrowDown size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </section>
  );
}
