import { createClient, type User } from '@supabase/supabase-js';
import type { DaybookStore } from '../types/daybook';
import { validateImportedStore } from './storage';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const supabase =
  SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;

export const TRACKER_SCHEMA_SQL = `create table if not exists public.tracker_stores (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.tracker_stores enable row level security;

drop policy if exists "Users manage own tracker store" on public.tracker_stores;
create policy "Users manage own tracker store"
  on public.tracker_stores
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);`;

export type CloudSyncState =
  | 'local-only'
  | 'syncing'
  | 'synced'
  | 'schema-missing'
  | 'error';

export function isStoreEmpty(store: DaybookStore): boolean {
  return (
    store.habits.length === 0 &&
    Object.keys(store.days).length === 0 &&
    store.learningLogs.length === 0 &&
    store.brainDump.length === 0 &&
    store.expenses.length === 0 &&
    store.mediaShelf.length === 0
  );
}

export async function fetchCloudStore(user: User): Promise<{
  store: DaybookStore | null;
  schemaMissing?: boolean;
  error?: string;
}> {
  if (!supabase) return { store: null, error: 'Supabase is not configured.' };

  const { data, error } = await supabase
    .from('tracker_stores')
    .select('data, updated_at')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    if (error.code === 'PGRST205' || error.message.includes('tracker_stores')) {
      return { store: null, schemaMissing: true, error: error.message };
    }
    return { store: null, error: error.message };
  }

  if (!data || !data.data) {
    return { store: null };
  }

  if (!validateImportedStore(data.data)) {
    return { store: null, error: 'Cloud data format was invalid.' };
  }

  return {
    store: {
      ...data.data,
      updatedAt: data.updated_at ?? data.data.updatedAt,
      currencySymbol: '₹',
    },
  };
}

export async function upsertCloudStore(
  user: User,
  store: DaybookStore,
): Promise<{ ok: boolean; schemaMissing?: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };

  const { error } = await supabase.from('tracker_stores').upsert(
    {
      user_id: user.id,
      data: store,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );

  if (error) {
    if (error.code === 'PGRST205' || error.message.includes('tracker_stores')) {
      return { ok: false, schemaMissing: true, error: error.message };
    }
    return { ok: false, error: error.message };
  }

  return { ok: true };
}
