// Outbox sync: scans are always written locally first (works offline), then sent
// to the SyncTarget when there is a connection. Unsent scans stay in the queue.
import type { Repository } from '../data/repository';
import type { SyncTarget } from './syncTarget';

export interface SyncState {
  online: boolean;
  pending: number;
  syncing: boolean;
  lastSyncAt?: string;
  lastError?: string;
}

export class SyncService {
  private state: SyncState = { online: true, pending: 0, syncing: false };
  private listeners = new Set<(s: SyncState) => void>();
  private running?: Promise<void>;

  constructor(
    private repo: Repository,
    private target: SyncTarget,
    private isOnline: () => boolean = () => globalThis.navigator?.onLine ?? true,
    private now: () => string = () => new Date().toISOString(),
    private batchSize = 50,
  ) {}

  getState(): SyncState { return this.state; }

  subscribe(fn: (s: SyncState) => void): () => void {
    this.listeners.add(fn); fn(this.state);
    return () => this.listeners.delete(fn);
  }

  private set(patch: Partial<SyncState>) {
    this.state = { ...this.state, ...patch };
    for (const l of this.listeners) l(this.state);
  }

  async refreshPending(): Promise<void> {
    this.set({ pending: (await this.repo.getUnsyncedEvents()).length, online: this.isOnline() });
  }

  /** Sends all pending scans (oldest first, in batches). Safe to call often; runs one at a time. */
  syncNow(): Promise<void> {
    if (!this.running) this.running = this.run().finally(() => { this.running = undefined; });
    return this.running;
  }

  private async run(): Promise<void> {
    if (!this.isOnline()) { await this.refreshPending(); return; }
    this.set({ syncing: true, online: true });
    try {
      for (;;) {
        const pending = (await this.repo.getUnsyncedEvents()).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
        if (!pending.length) break;
        const batch = pending.slice(0, this.batchSize);
        const { accepted } = await this.target.pushEvents(batch);
        if (!accepted.length) throw new Error('Server accepteerde niets');
        await this.repo.markSynced(accepted, this.now());
      }
      this.set({ lastSyncAt: this.now(), lastError: undefined });
    } catch (e) {
      this.set({ lastError: (e as Error).message });
    } finally {
      this.set({ syncing: false });
      await this.refreshPending();
    }
  }

  /** Browser wiring: sync when the connection returns, after local writes and every 30 s. */
  start(): () => void {
    let t: ReturnType<typeof setTimeout> | undefined;
    const soon = () => { clearTimeout(t); t = setTimeout(() => this.syncNow(), 1000); };
    const onOnline = () => this.syncNow();
    const onOffline = () => this.set({ online: false });
    globalThis.addEventListener?.('online', onOnline);
    globalThis.addEventListener?.('offline', onOffline);
    const unsub = this.repo.subscribe(() => { this.refreshPending(); soon(); });
    const iv = setInterval(() => this.syncNow(), 30_000);
    this.syncNow();
    return () => {
      globalThis.removeEventListener?.('online', onOnline);
      globalThis.removeEventListener?.('offline', onOffline);
      unsub(); clearInterval(iv); clearTimeout(t);
    };
  }
}
