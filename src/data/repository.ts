// Storage abstraction. The test uses IndexedDB in the browser (DexieRepository);
// later an ApiRepository can implement the same interface against a server.
import type { Customer, Hall, Logger, Mapping, ScanEvent } from '../domain/types';
import type { Changes } from '../domain/scanning';

export interface SeedData {
  customers: Customer[];
  halls: Hall[];
  mappings: Mapping[];
  loggers: Logger[];
  events: ScanEvent[];
}

export interface Repository {
  getCustomers(): Promise<Customer[]>;
  saveCustomer(c: Customer): Promise<void>;
  getHalls(): Promise<Hall[]>;
  getHall(id: string): Promise<Hall | undefined>;
  saveHall(h: Hall): Promise<void>;
  getMappings(): Promise<Mapping[]>;
  getMapping(id: string): Promise<Mapping | undefined>;
  saveMapping(m: Mapping): Promise<void>;

  getLoggers(): Promise<Logger[]>;
  getLogger(number: string): Promise<Logger | undefined>;
  getLoggersInMapping(mappingId: string): Promise<Logger[]>;

  /** Writes logger updates and scan events in one transaction. */
  applyChanges(changes: Changes): Promise<void>;
  getScanEvents(): Promise<ScanEvent[]>;

  /** Outbox for later sync with a server. */
  getUnsyncedEvents(): Promise<ScanEvent[]>;
  markSynced(ids: string[], at: string): Promise<void>;

  isEmpty(): Promise<boolean>;
  replaceAll(data: SeedData): Promise<void>;

  /** Called after every write, so screens can refresh. */
  subscribe(listener: () => void): () => void;
}

export abstract class BaseRepository {
  private listeners = new Set<() => void>();
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  protected notify(): void {
    for (const l of this.listeners) l();
  }
}
