// Where scan events go once there is a connection. Test: MockSyncTarget (no real server).
// Later: e.g. an API on the company AWS implementing the same interface.
import type { ScanEvent } from '../domain/types';

export interface SyncTarget {
  readonly name: string;
  /**
   * Sends events. Returns the ids the server accepted (stored). Must be idempotent:
   * the same event (same id) may be sent twice after a lost response.
   * Throws when the server cannot be reached.
   */
  pushEvents(events: ScanEvent[]): Promise<{ accepted: string[] }>;
}
