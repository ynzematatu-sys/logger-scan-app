// FAKE data source for the test environment. Every logger is online unless it is
// switched off in the test panel. A few loggers start offline so warnings show up.
import type { LoggerStatus } from '../domain/types';
import type { LoggerStatusSource } from './statusSource';

const STORAGE_KEY = 'mock-offline-loggers';
export const DEFAULT_OFFLINE = ['1037', '1074', '1111', '1148', '1185', '1222', '1259', '1296', '1333', '1370'];

interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export class MockStatusSource implements LoggerStatusSource {
  readonly name = 'Nep-databron (test)';
  private offline: Set<string>;
  private listeners = new Set<() => void>();

  constructor(private store: KeyValueStore | undefined = globalThis.localStorage) {
    const saved = store?.getItem(STORAGE_KEY);
    this.offline = new Set(saved ? (JSON.parse(saved) as string[]) : DEFAULT_OFFLINE);
  }

  async getStatuses(numbers: string[]): Promise<Record<string, LoggerStatus>> {
    const now = Date.now();
    const out: Record<string, LoggerStatus> = {};
    // Like a real online source: without a connection the status cannot be checked.
    if (globalThis.navigator?.onLine === false) {
      for (const n of numbers) out[n] = { state: 'onbekend' };
      return out;
    }
    for (const n of numbers) {
      out[n] = this.offline.has(n)
        ? { state: 'offline', lastSeen: new Date(now - 6 * 3600_000).toISOString() }
        : { state: 'online', lastSeen: new Date(now - (now % 300_000)).toISOString() }; // last 5-min tick
    }
    return out;
  }

  isOnline(n: string): boolean { return !this.offline.has(n); }
  offlineList(): string[] { return [...this.offline].sort((a, b) => a.localeCompare(b, 'nl', { numeric: true })); }

  setOnline(n: string, online: boolean): void {
    if (online) this.offline.delete(n); else this.offline.add(n);
    this.save();
  }
  setAll(offline: string[]): void { this.offline = new Set(offline); this.save(); }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private save(): void {
    this.store?.setItem(STORAGE_KEY, JSON.stringify([...this.offline]));
    for (const l of this.listeners) l();
  }
}
