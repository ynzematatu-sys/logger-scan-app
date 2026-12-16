// FAKE server for the test environment. Remembers which event ids it "received"
// (in localStorage) and can be made unreachable from the test panel.
import type { ScanEvent } from '../domain/types';
import type { SyncTarget } from './syncTarget';

interface KeyValueStore { getItem(k: string): string | null; setItem(k: string, v: string): void }
const K_REACH = 'mock-server-reachable';
const K_RECEIVED = 'mock-server-received';

export class MockSyncTarget implements SyncTarget {
  readonly name = 'Nep-server (test)';
  constructor(private store: KeyValueStore | undefined = globalThis.localStorage, private latencyMs = 300) {}

  get reachable(): boolean { return this.store?.getItem(K_REACH) !== 'nee'; }
  set reachable(v: boolean) { this.store?.setItem(K_REACH, v ? 'ja' : 'nee'); }
  receivedCount(): number { return this.received().size; }
  reset(): void { this.store?.setItem(K_RECEIVED, '[]'); }

  private received(): Set<string> {
    return new Set(JSON.parse(this.store?.getItem(K_RECEIVED) ?? '[]') as string[]);
  }

  async pushEvents(events: ScanEvent[]): Promise<{ accepted: string[] }> {
    if (this.latencyMs) await new Promise((r) => setTimeout(r, this.latencyMs));
    if (!this.reachable) throw new Error('Nep-server niet bereikbaar');
    const got = this.received();
    for (const e of events) got.add(e.id); // idempotent: a set of ids
    this.store?.setItem(K_RECEIVED, JSON.stringify([...got]));
    return { accepted: events.map((e) => e.id) };
  }
}
