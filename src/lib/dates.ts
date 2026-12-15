import type { DateKey } from '../types/daybook';

export function toDateKey(date: Date): DateKey {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fromDateKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: DateKey, delta: number): DateKey {
  const d = fromDateKey(key);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export function getTodayKey(): DateKey {
  return toDateKey(new Date());
}

export function getWeekStartKey(key: DateKey): DateKey {
  const d = fromDateKey(key);
  const day = d.getDay(); // 0 = Sun, 1 = Mon...
  const diffToMon = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMon);
  return toDateKey(d);
}

export function getMonthPrefix(key: DateKey): string {
  return key.slice(0, 7); // YYYY-MM
}

export function formatReadableDate(key: DateKey): string {
  const d = fromDateKey(key);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDay(key: DateKey): { weekday: string; dayNum: string; month: string } {
  const d = fromDateKey(key);
  return {
    weekday: d.toLocaleDateString(undefined, { weekday: 'short' }),
    dayNum: String(d.getDate()),
    month: d.toLocaleDateString(undefined, { month: 'short' }),
  };
}

export function getRelativeDayLabel(key: DateKey, todayKey: DateKey): string | null {
  if (key === todayKey) return 'Today';
  if (key === addDays(todayKey, -1)) return 'Yesterday';
  if (key === addDays(todayKey, 1)) return 'Tomorrow';
  return null;
}

/**
 * Generates an array of DateKeys for the last `weeks` weeks ending at `endKey`,
 * aligned to Monday-Sunday columns for a GitHub-style contribution grid.
 */
export function getHeatmapGrid(endKey: DateKey, weeks = 52): { weeks: (DateKey | null)[][]; monthLabels: { col: number; label: string }[] } {
  const endDate = fromDateKey(endKey);
  const endDow = (endDate.getDay() + 6) % 7; // Mon=0 .. Sun=6
  const totalDays = (weeks - 1) * 7 + endDow + 1;
  const startKey = addDays(endKey, -(totalDays - 1));

  const grid: (DateKey | null)[][] = [];
  const monthLabels: { col: number; label: string }[] = [];
  let lastMonth = -1;
  let cursor = startKey;

  for (let w = 0; w < weeks; w++) {
    const col: (DateKey | null)[] = [];
    for (let r = 0; r < 7; r++) {
      if (cursor > endKey) {
        col.push(null);
      } else {
        col.push(cursor);
        const d = fromDateKey(cursor);
        if (r === 0 && d.getMonth() !== lastMonth) {
          monthLabels.push({
            col: w,
            label: d.toLocaleDateString(undefined, { month: 'short' }),
          });
          lastMonth = d.getMonth();
        }
        cursor = addDays(cursor, 1);
      }
    }
    grid.push(col);
  }

  return { weeks: grid, monthLabels };
}
