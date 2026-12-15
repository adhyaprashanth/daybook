import type { DaybookStore, DayRecord } from '../types/daybook';

export function createEmptyDay(date: string): DayRecord {
  return {
    date,
    completedHabitIds: [],
    workout: {
      status: null,
      type: 'Strength',
      durationMinutes: 40,
      note: '',
    },
    sleep: {
      bedtime: '23:00',
      wakeTime: '07:00',
      quality: null,
      note: '',
    },
    top3: [],
  };
}

export function createSampleStore(): DaybookStore {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    currencySymbol: '₹',
    habits: [],
    days: {},
    learningLogs: [],
    brainDump: [],
    expenses: [],
    mediaShelf: [],
  };
}
