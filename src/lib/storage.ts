import type { DateKey, DaybookStore, DayRecord } from '../types/daybook';
import { addDays, getTodayKey } from './dates';
import { createEmptyDay, createSampleStore } from './seed';

const STORAGE_KEY = 'daybook:v2';

export function loadStore(): DaybookStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createSampleStore();
      saveStore(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as DaybookStore;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.habits)) {
      const seeded = createSampleStore();
      saveStore(seeded);
      return seeded;
    }
    return {
      ...parsed,
      currencySymbol: '₹',
    };
  } catch {
    return createSampleStore();
  }
}

export function saveStore(store: DaybookStore): void {
  try {
    const payload: DaybookStore = {
      ...store,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function validateImportedStore(data: unknown): data is DaybookStore {
  if (!data || typeof data !== 'object') return false;
  const candidate = data as Partial<DaybookStore>;
  return (
    candidate.version === 1 &&
    Array.isArray(candidate.habits) &&
    typeof candidate.days === 'object' &&
    candidate.days !== null &&
    Array.isArray(candidate.learningLogs) &&
    Array.isArray(candidate.brainDump) &&
    Array.isArray(candidate.expenses) &&
    Array.isArray(candidate.mediaShelf)
  );
}

export function getDayRecord(store: DaybookStore, date: DateKey): DayRecord {
  const empty = createEmptyDay(date);
  const stored = store.days[date];
  if (!stored) return empty;
  return {
    ...empty,
    ...stored,
    sleep: stored.sleep ?? empty.sleep,
  };
}

/**
 * Computes a 0..4 activity intensity score for the contribution heatmap
 * based on habits, workout, learning logs, top-3 tasks, and daily check-in.
 */
export function getDayActivityScore(store: DaybookStore, date: DateKey): {
  level: 0 | 1 | 2 | 3 | 4;
  points: number;
  summary: string[];
} {
  const day = store.days[date];
  const hasLearning = store.learningLogs.some((l) => l.date === date);
  const activeHabits = store.habits.filter((h) => !h.archived);

  if (!day && !hasLearning) {
    return { level: 0, points: 0, summary: ['No activity logged'] };
  }

  let points = 0;
  const summary: string[] = [];

  if (day) {
    const completedCount = day.completedHabitIds.length;
    if (completedCount > 0) {
      const ratio = activeHabits.length > 0 ? completedCount / activeHabits.length : 1;
      points += ratio >= 0.75 ? 2 : 1;
      summary.push(`${completedCount} habit${completedCount === 1 ? '' : 's'}`);
    }
    if (day.workout.status === 'completed') {
      points += 2;
      summary.push(`${day.workout.type} workout`);
    } else if (day.workout.status === 'rest') {
      points += 1;
      summary.push('Rest day');
    }
    const doneTasks = day.top3.filter((t) => t.completed).length;
    if (doneTasks > 0) {
      points += 1;
      summary.push(`${doneTasks} top task${doneTasks === 1 ? '' : 's'}`);
    }
    if (day.sleep?.quality !== null && day.sleep?.quality !== undefined) {
      points += 1;
      summary.push(`Sleep (${day.sleep.quality})`);
    }
    if (day.fedKoi) {
      points += 1;
      summary.push('Fed koi');
    }
  }

  if (hasLearning) {
    points += 2;
    summary.push('Learning log');
  }

  let level: 0 | 1 | 2 | 3 | 4 = 0;
  if (points >= 6) level = 4;
  else if (points >= 4) level = 3;
  else if (points >= 2) level = 2;
  else if (points >= 1) level = 1;

  return { level, points, summary: summary.length ? summary : ['No activity logged'] };
}

function computeConsecutiveStreak(
  todayKey: DateKey,
  predicate: (date: DateKey) => boolean,
): number {
  let streak = 0;
  let cursor = todayKey;

  // If today hasn't been logged yet, allow streak to continue from yesterday
  if (!predicate(cursor)) {
    cursor = addDays(cursor, -1);
  }

  while (predicate(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
    if (streak > 366) break;
  }

  return streak;
}

export function computeStreaks(store: DaybookStore): {
  checkInStreak: number;
  workoutStreak: number;
  learningStreak: number;
} {
  const todayKey = getTodayKey();

  const checkInStreak = computeConsecutiveStreak(todayKey, (date) => {
    return getDayActivityScore(store, date).level > 0;
  });

  const workoutStreak = computeConsecutiveStreak(todayKey, (date) => {
    const day = store.days[date];
    if (!day) return false;
    return day.workout.status === 'completed' || day.workout.status === 'rest';
  });

  const learningDates = new Set(store.learningLogs.map((l) => l.date));
  const learningStreak = computeConsecutiveStreak(todayKey, (date) => {
    return learningDates.has(date);
  });

  return { checkInStreak, workoutStreak, learningStreak };
}
