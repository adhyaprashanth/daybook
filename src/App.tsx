import { useEffect, useState } from 'react';
import { Flame, Moon, Settings, Sun } from 'lucide-react';
import type {
  DateKey,
  DaybookStore,
  DayRecord,
  ExpenseCategory,
  MediaStatus,
  MediaType,
  WorkoutEntry,
} from './types/daybook';
import { getTodayKey } from './lib/dates';
import { createSampleStore } from './lib/seed';
import { computeStreaks, getDayRecord, loadStore, saveStore } from './lib/storage';
import { DateNavBar } from './components/DateNavBar';
import { AnalyticsRow } from './components/AnalyticsRow';
import { HabitsCard } from './components/HabitsCard';
import { WorkoutCard } from './components/WorkoutCard';
import { LearningCard } from './components/LearningCard';
import { TasksCard } from './components/TasksCard';
import { ExpensesCard } from './components/ExpensesCard';
import { SleepCard } from './components/SleepCard';
import { MediaShelfCard } from './components/MediaShelfCard';
import { HomeHero } from './components/HomeHero';
import { WaterBackdrop, type PondTheme } from './components/WaterBackdrop';
import { SettingsModal } from './components/SettingsModal';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function App() {
  const [store, setStore] = useState<DaybookStore>(() => loadStore());
  const [selectedDate, setSelectedDate] = useState<DateKey>(() => getTodayKey());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pondTheme, setPondTheme] = useState<PondTheme>('night');

  useEffect(() => {
    saveStore(store);
  }, [store]);

  const currentDay = getDayRecord(store, selectedDate);
  const streaks = computeStreaks(store);

  const updateDay = (updater: (day: DayRecord) => DayRecord) => {
    setStore((prev) => {
      const existing = getDayRecord(prev, selectedDate);
      return {
        ...prev,
        days: {
          ...prev.days,
          [selectedDate]: updater(existing),
        },
      };
    });
  };

  // Habits
  const handleToggleHabit = (habitId: string) => {
    updateDay((day) => {
      const exists = day.completedHabitIds.includes(habitId);
      return {
        ...day,
        completedHabitIds: exists
          ? day.completedHabitIds.filter((id) => id !== habitId)
          : [...day.completedHabitIds, habitId],
      };
    });
  };

  const handleAddHabit = (name: string, target: string) => {
    setStore((prev) => ({
      ...prev,
      habits: [
        ...prev.habits,
        {
          id: makeId('hab'),
          name,
          target: target || undefined,
          archived: false,
          createdAt: selectedDate,
        },
      ],
    }));
  };

  const handleEditHabit = (habitId: string, name: string, target: string) => {
    setStore((prev) => ({
      ...prev,
      habits: prev.habits.map((h) =>
        h.id === habitId ? { ...h, name, target: target || undefined } : h,
      ),
    }));
  };

  const handleArchiveHabit = (habitId: string) => {
    setStore((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === habitId ? { ...h, archived: true } : h)),
    }));
  };

  const handleRestoreHabit = (habitId: string) => {
    setStore((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === habitId ? { ...h, archived: false } : h)),
    }));
  };

  // Workout
  const handleWorkoutChange = (next: WorkoutEntry) => {
    updateDay((day) => ({ ...day, workout: next }));
  };

  // Learning
  const handleAddLearning = (minutesSpent: number, note: string) => {
    setStore((prev) => ({
      ...prev,
      learningLogs: [
        {
          id: makeId('learn'),
          date: selectedDate,
          minutesSpent,
          note,
          createdAt: new Date().toISOString(),
        },
        ...prev.learningLogs,
      ],
    }));
  };

  const handleDeleteLearning = (id: string) => {
    setStore((prev) => ({
      ...prev,
      learningLogs: prev.learningLogs.filter((l) => l.id !== id),
    }));
  };

  // Tasks & Brain Dump
  const handleAddTop3 = (title: string) => {
    updateDay((day) => {
      if (day.top3.length >= 3) return day;
      return {
        ...day,
        top3: [
          ...day.top3,
          { id: makeId('top'), title, completed: false, createdAt: selectedDate },
        ],
      };
    });
  };

  const handleToggleTop3 = (id: string) => {
    updateDay((day) => ({
      ...day,
      top3: day.top3.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)),
    }));
  };

  const handleDeleteTop3 = (id: string) => {
    updateDay((day) => ({
      ...day,
      top3: day.top3.filter((t) => t.id !== id),
    }));
  };

  const handleAddBrainDump = (title: string) => {
    setStore((prev) => ({
      ...prev,
      brainDump: [
        { id: makeId('bd'), title, completed: false, createdAt: selectedDate },
        ...prev.brainDump,
      ],
    }));
  };

  const handleToggleBrainDump = (id: string) => {
    setStore((prev) => ({
      ...prev,
      brainDump: prev.brainDump.map((t) =>
        t.id === id ? { ...t, completed: !t.completed } : t,
      ),
    }));
  };

  const handleDeleteBrainDump = (id: string) => {
    setStore((prev) => ({
      ...prev,
      brainDump: prev.brainDump.filter((t) => t.id !== id),
    }));
  };

  const handlePromoteToTop3 = (id: string): boolean => {
    const day = getDayRecord(store, selectedDate);
    if (day.top3.length >= 3) return false;
    const item = store.brainDump.find((b) => b.id === id);
    if (!item) return false;

    setStore((prev) => {
      const targetDay = getDayRecord(prev, selectedDate);
      if (targetDay.top3.length >= 3) return prev;
      return {
        ...prev,
        brainDump: prev.brainDump.filter((b) => b.id !== id),
        days: {
          ...prev.days,
          [selectedDate]: {
            ...targetDay,
            top3: [...targetDay.top3, { ...item, completed: false }],
          },
        },
      };
    });
    return true;
  };

  // Expenses
  const handleAddExpense = (amount: number, category: ExpenseCategory, label: string) => {
    setStore((prev) => ({
      ...prev,
      expenses: [
        {
          id: makeId('exp'),
          date: selectedDate,
          amount,
          category,
          label,
          createdAt: new Date().toISOString(),
        },
        ...prev.expenses,
      ],
    }));
  };

  const handleDeleteExpense = (id: string) => {
    setStore((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));
  };

  // Media Shelf
  const handleAddMedia = (
    title: string,
    type: MediaType,
    status: MediaStatus,
    url?: string,
    note?: string,
  ) => {
    setStore((prev) => ({
      ...prev,
      mediaShelf: [
        {
          id: makeId('med'),
          title,
          type,
          status,
          url,
          note,
          createdAt: selectedDate,
        },
        ...prev.mediaShelf,
      ],
    }));
  };

  const handleCycleMediaStatus = (id: string) => {
    const order: MediaStatus[] = ['To Watch/Read', 'In Progress', 'Done'];
    setStore((prev) => ({
      ...prev,
      mediaShelf: prev.mediaShelf.map((item) => {
        if (item.id !== id) return item;
        const nextStatus = order[(order.indexOf(item.status) + 1) % order.length];
        return { ...item, status: nextStatus };
      }),
    }));
  };

  const handleDeleteMedia = (id: string) => {
    setStore((prev) => ({
      ...prev,
      mediaShelf: prev.mediaShelf.filter((m) => m.id !== id),
    }));
  };

  const scrollToId = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <WaterBackdrop
        theme={pondTheme}
        onToggleTheme={() => setPondTheme((t) => (t === 'night' ? 'day' : 'night'))}
        onRoseSecret={() => setPondTheme('rose')}
      />
      <div className={`app-shell ${pondTheme === 'day' ? 'app-shell--day' : ''}`}>
        <header className="topbar">
          <div className="brand">
            <span className="brand-title">Tracker</span>
          </div>

          <nav className="topbar-links" aria-label="Quick sections">
            <button type="button" className="topbar-link" onClick={() => scrollToId('ledger')}>
              Ledger
            </button>
            <button type="button" className="topbar-link" onClick={() => scrollToId('habits-card')}>
              Habits
            </button>
            <button type="button" className="topbar-link" onClick={() => scrollToId('workout-card')}>
              Workout
            </button>
            <button type="button" className="topbar-link" onClick={() => scrollToId('tasks-card')}>
              Tasks
            </button>
            <button type="button" className="topbar-link" onClick={() => scrollToId('learning-card')}>
              Learning
            </button>
            <button type="button" className="topbar-link" onClick={() => scrollToId('expenses-card')}>
              Expenses
            </button>
            <button type="button" className="topbar-link" onClick={() => scrollToId('sleep-card')}>
              Sleep
            </button>
            <button type="button" className="topbar-link" onClick={() => scrollToId('media-card')}>
              Media
            </button>
          </nav>

          <div className="topbar-actions">
            <button
              type="button"
              className="topbar-link"
              onClick={() => setPondTheme((t) => (t === 'night' ? 'day' : 'night'))}
              title={pondTheme === 'night' ? 'Switch to day pond' : 'Switch to night pond'}
              aria-label="Toggle day or night pond"
            >
              {pondTheme === 'night' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button
              type="button"
              className="streak-pill"
              onClick={() => scrollToId('ledger')}
              title="Daily check-in streak"
            >
              <Flame size={15} aria-hidden="true" />
              <span className="mono">{streaks.checkInStreak}d streak</span>
            </button>
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings size={15} />
              <span>Settings & Backup</span>
            </button>
          </div>
        </header>

      <HomeHero
        currentDay={currentDay}
        selectedDate={selectedDate}
        onJumpToLedger={() => scrollToId('ledger')}
        onJumpToSleep={() => scrollToId('sleep-card')}
      />

      <div id="ledger">
        <DateNavBar selectedDate={selectedDate} onSelectDate={setSelectedDate} />
      </div>

      <AnalyticsRow
        store={store}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
      />

      <main className="dashboard-grid">
        <HabitsCard
          habits={store.habits}
          completedIds={currentDay.completedHabitIds}
          onToggleHabit={handleToggleHabit}
          onAddHabit={handleAddHabit}
          onEditHabit={handleEditHabit}
          onArchiveHabit={handleArchiveHabit}
        />

        <WorkoutCard
          workout={currentDay.workout}
          onChange={handleWorkoutChange}
        />

        <TasksCard
          top3={currentDay.top3}
          brainDump={store.brainDump}
          onAddTop3={handleAddTop3}
          onToggleTop3={handleToggleTop3}
          onDeleteTop3={handleDeleteTop3}
          onAddBrainDump={handleAddBrainDump}
          onToggleBrainDump={handleToggleBrainDump}
          onDeleteBrainDump={handleDeleteBrainDump}
          onPromoteToTop3={handlePromoteToTop3}
        />

        <LearningCard
          selectedDate={selectedDate}
          logs={store.learningLogs}
          onAddLog={handleAddLearning}
          onDeleteLog={handleDeleteLearning}
        />

        <ExpensesCard
          selectedDate={selectedDate}
          expenses={store.expenses}
          onAddExpense={handleAddExpense}
          onDeleteExpense={handleDeleteExpense}
        />

        <SleepCard
          sleep={currentDay.sleep}
          onChange={(sleep) => updateDay((d) => ({ ...d, sleep }))}
        />

        <MediaShelfCard
          items={store.mediaShelf}
          onAddItem={handleAddMedia}
          onCycleStatus={handleCycleMediaStatus}
          onDeleteItem={handleDeleteMedia}
        />
      </main>

      {settingsOpen && (
        <SettingsModal
          store={store}
          onClose={() => setSettingsOpen(false)}
          onImportStore={(next) => setStore(next)}
          onResetSample={() => setStore(createSampleStore())}
          onRestoreHabit={handleRestoreHabit}
        />
      )}
      </div>
    </>
  );
}
