// Where "does this logger send data?" comes from.
// Test: MockStatusSource. Later: e.g. a Sense Anywhere API client or our own sensors,
// implementing the same interface. Nothing else in the app needs to change.
import type { LoggerStatus } from '../domain/types';

export interface LoggerStatusSource {
  /** Short name shown in the UI, e.g. "Nep-databron (test)". */
  readonly name: string;
  /** Unknown numbers or an unreachable source should give state 'onbekend', not throw. */
  getStatuses(numbers: string[]): Promise<Record<string, LoggerStatus>>;
  /** Optional: notify when statuses may have changed (otherwise the UI polls). */
  subscribe?(listener: () => void): () => void;
}
