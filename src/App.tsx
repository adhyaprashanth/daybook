import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Flame, Settings } from 'lucide-react';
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
import {
  fetchCloudStore,
  isStoreEmpty,
  supabase,
  upsertCloudStore,
  type CloudSyncState,
} from './lib/supabase';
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

  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudState, setCloudState] = useState<CloudSyncState>('local-only');
  const [cloudError, setCloudError] = useState<string | null>(null);
  const skipNextCloudPush = useRef(false);
  const storeRef = useRef(store);
  storeRef.current = store;

  useEffect(() => {
    saveStore(store);
  }, [store]);

  const hydrateFromCloud = useCallback(async (user: User) => {
    setCloudState('syncing');
    setCloudError(null);
    const res = await fetchCloudStore(user);
    if (res.schemaMissing) {
      setCloudState('schema-missing');
      setCloudError(res.error ?? null);
      return;
    }
    if (res.error) {
      setCloudState('error');
      setCloudError(res.error);
      return;
    }

    const local = storeRef.current;
    if (res.store) {
      // Adopt cloud data if local is empty or cloud is newer
      if (isStoreEmpty(local) || res.store.updatedAt > local.updatedAt) {
        skipNextCloudPush.current = true;
        setStore(res.store);
        saveStore(res.store);
      } else if (!isStoreEmpty(local) && local.updatedAt > res.store.updatedAt) {
        await upsertCloudStore(user, local);
      }
      setCloudState('synced');
    } else if (!isStoreEmpty(local)) {
      const up = await upsertCloudStore(user, local);
      setCloudState(up.ok ? 'synced' : up.schemaMissing ? 'schema-missing' : 'error');
      setCloudError(up.error ?? null);
    } else {
      setCloudState('synced');
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const u = data.session?.user ?? null;
      setCloudUser(u);
      if (u) {
        hydrateFromCloud(u);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user ?? null;
      setCloudUser(u);
      if (u) {
        hydrateFromCloud(u);
      } else {
        setCloudState('local-only');
        setCloudError(null);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [hydrateFromCloud]);

  // Debounced automatic cloud sync whenever store updates while signed in
  useEffect(() => {
    if (!cloudUser) return;
    if (skipNextCloudPush.current) {
      skipNextCloudPush.current = false;
      return;
    }
    setCloudState('syncing');
    const timer = window.setTimeout(async () => {
      const res = await upsertCloudStore(cloudUser, store);
      if (res.ok) {
        setCloudState('synced');
        setCloudError(null);
      } else {
        setCloudState(res.schemaMissing ? 'schema-missing' : 'error');
        setCloudError(res.error ?? 'Cloud sync failed.');
      }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [store, cloudUser]);

  const handleSyncNow = async () => {
    if (!cloudUser) return;
    setCloudState('syncing');
    const res = await upsertCloudStore(cloudUser, store);
    setCloudState(res.ok ? 'synced' : res.schemaMissing ? 'schema-missing' : 'error');
    setCloudError(res.error ?? null);
  };

  const handlePullCloud = async () => {
    if (!cloudUser) return;
    setCloudState('syncing');
    const res = await fetchCloudStore(cloudUser);
    if (res.store) {
      skipNextCloudPush.current = true;
      setStore(res.store);
      saveStore(res.store);
      setCloudState('synced');
      setCloudError(null);
    } else {
      setCloudState(res.schemaMissing ? 'schema-missing' : res.error ? 'error' : 'synced');
      setCloudError(res.error ?? null);
    }
  };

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

  const handleFeedKoi = useCallback(() => {
    const todayKey = getTodayKey();
    setStore((prev) => {
      const existing = getDayRecord(prev, todayKey);
      if (existing.fedKoi) return prev;
      return {
        ...prev,
        days: {
          ...prev.days,
          [todayKey]: { ...existing, fedKoi: true },
        },
      };
    });
  }, []);

  return (
    <>
      <WaterBackdrop
        theme={pondTheme}
        onToggleTheme={() => setPondTheme((t) => (t === 'night' ? 'day' : 'night'))}
        onRoseSecret={() => setPondTheme('rose')}
        onFeedKoi={handleFeedKoi}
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
              title="Settings & JSON Backup"
            >
              <Settings size={15} />
              <span>Settings</span>
            </button>
          </div>
        </header>

      <HomeHero
        selectedDate={selectedDate}
        pondTheme={pondTheme}
        onJumpToLedger={() => scrollToId('ledger')}
        onTogglePondTheme={() => setPondTheme((t) => (t === 'night' ? 'day' : 'night'))}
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
          cloudUser={cloudUser}
          cloudState={cloudState}
          cloudError={cloudError}
          onSyncNow={handleSyncNow}
          onPullCloud={handlePullCloud}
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
