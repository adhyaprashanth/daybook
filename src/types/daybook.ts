export type DateKey = string; // YYYY-MM-DD in local time

export interface HabitDefinition {
  id: string;
  name: string;
  target?: string; // e.g. "2.5L", "8h", "20m"
  archived: boolean;
  createdAt: string;
}

export type WorkoutStatus = 'completed' | 'rest' | 'missed';
export type WorkoutType = 'Strength' | 'Cardio' | 'Mobility' | 'Sport' | 'Other';

export interface WorkoutEntry {
  status: WorkoutStatus | null;
  type: WorkoutType;
  durationMinutes: number;
  note: string;
}

export type LearningCategory =
  | 'Tech/Tinkering'
  | 'Languages'
  | 'Art/Music'
  | 'Cooking'
  | 'Reading'
  | 'Other';

export interface LearningEntry {
  id: string;
  date: DateKey;
  category?: LearningCategory;
  minutesSpent: number;
  note: string;
  createdAt: string;
}

export interface TaskItem {
  id: string;
  title: string;
  completed: boolean;
  createdAt: string;
}

export type ExpenseCategory =
  | 'Food'
  | 'Transport'
  | 'Shopping'
  | 'Entertainment'
  | 'Other';

export interface ExpenseEntry {
  id: string;
  date: DateKey;
  amount: number;
  category: ExpenseCategory;
  label: string;
  createdAt: string;
}

export type MediaType = 'Movie' | 'Show' | 'Book' | 'Link';
export type MediaStatus = 'To Watch/Read' | 'In Progress' | 'Done';

export interface MediaItem {
  id: string;
  title: string;
  type: MediaType;
  status: MediaStatus;
  url?: string;
  note?: string;
  createdAt: string;
}

export type SleepQuality = 'Deep' | 'Good' | 'Restless';

export interface SleepEntry {
  bedtime: string; // HH:MM (24h)
  wakeTime: string; // HH:MM (24h)
  quality: SleepQuality | null;
  note: string;
}

export interface DayRecord {
  date: DateKey;
  completedHabitIds: string[];
  workout: WorkoutEntry;
  sleep: SleepEntry;
  top3: TaskItem[];
  fedKoi?: boolean;
}

export interface DaybookStore {
  version: 1;
  updatedAt: string;
  currencySymbol: string;
  habits: HabitDefinition[];
  days: Record<DateKey, DayRecord>;
  learningLogs: LearningEntry[];
  brainDump: TaskItem[];
  expenses: ExpenseEntry[];
  mediaShelf: MediaItem[];
}
