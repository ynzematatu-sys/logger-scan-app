import { useCallback, useEffect, useState } from 'react';
import { repo, statusSource, syncService } from '../services';
import type { SyncState } from '../sync/syncService';
import type { Customer, Hall, LoggerStatus, Mapping } from '../domain/types';

/** Runs an async query and re-runs it after every repository write. */
export function useRepo<T>(query: () => Promise<T>, deps: unknown[]): T | undefined {
  const [value, setValue] = useState<T>();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(query, deps);
  useEffect(() => {
    let alive = true;
    const load = () => run().then((v) => alive && setValue(v));
    load();
    const unsub = repo.subscribe(load);
    return () => { alive = false; unsub(); };
  }, [run]);
  return value;
}

/** Live statuses for a set of loggers; refreshes on mock changes and every 15 s. */
export function useStatuses(numbers: string[]): Record<string, LoggerStatus> {
  const key = numbers.join(',');
  const [value, setValue] = useState<Record<string, LoggerStatus>>({});
  useEffect(() => {
    let alive = true;
    const list = key ? key.split(',') : [];
    const load = () => statusSource.getStatuses(list).then((v) => alive && setValue(v));
    load();
    const unsub = statusSource.subscribe?.(load);
    const t = setInterval(load, 15_000);
    addEventListener('online', load); addEventListener('offline', load);
    return () => { alive = false; unsub?.(); clearInterval(t); removeEventListener('online', load); removeEventListener('offline', load); };
  }, [key]);
  return value;
}

export interface Catalog { customers: Customer[]; halls: Hall[]; mappings: Mapping[] }

export function useCatalog(): Catalog | undefined {
  return useRepo(async () => {
    const [customers, halls, mappings] = await Promise.all([repo.getCustomers(), repo.getHalls(), repo.getMappings()]);
    customers.sort((a, b) => a.name.localeCompare(b.name, 'nl'));
    halls.sort((a, b) => a.name.localeCompare(b.name, 'nl'));
    mappings.sort((a, b) => b.year - a.year || a.season.localeCompare(b.season));
    return { customers, halls, mappings };
  }, []);
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('nl-NL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function useSyncState(): SyncState {
  const [s, setS] = useState<SyncState>(syncService.getState());
  useEffect(() => syncService.subscribe(setS), []);
  return s;
}
