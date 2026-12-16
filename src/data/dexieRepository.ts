// Browser storage in IndexedDB (via Dexie). Works offline.
import Dexie, { type Table } from 'dexie';
import type { Customer, Hall, Logger, Mapping, ScanEvent } from '../domain/types';
import type { Changes } from '../domain/scanning';
import { BaseRepository, type Repository, type SeedData } from './repository';

class LoggerScanDb extends Dexie {
  customers!: Table<Customer, string>;
  halls!: Table<Hall, string>;
  mappings!: Table<Mapping, string>;
  loggers!: Table<Logger, string>;
  scanEvents!: Table<ScanEvent, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      customers: 'id',
      halls: 'id, customerId',
      mappings: 'id, hallId, customerId',
      loggers: 'number, status, mappingId',
      scanEvents: 'id, loggerNumber, mappingId, timestamp',
    });
  }
}

export class DexieRepository extends BaseRepository implements Repository {
  private db: LoggerScanDb;

  constructor(dbName = 'logger-scan-test') {
    super();
    this.db = new LoggerScanDb(dbName);
  }

  getCustomers() { return this.db.customers.toArray(); }
  async saveCustomer(c: Customer) { await this.db.customers.put(c); this.notify(); }
  getHalls() { return this.db.halls.toArray(); }
  getHall(id: string) { return this.db.halls.get(id); }
  async saveHall(h: Hall) { await this.db.halls.put(h); this.notify(); }
  getMappings() { return this.db.mappings.toArray(); }
  getMapping(id: string) { return this.db.mappings.get(id); }
  async saveMapping(m: Mapping) { await this.db.mappings.put(m); this.notify(); }

  async getLoggers() {
    const all = await this.db.loggers.toArray();
    return all.sort((a, b) => a.number.localeCompare(b.number, 'nl', { numeric: true }));
  }
  getLogger(n: string) { return this.db.loggers.get(n); }
  getLoggersInMapping(mappingId: string) { return this.db.loggers.where('mappingId').equals(mappingId).toArray(); }

  async applyChanges(c: Changes) {
    await this.db.transaction('rw', this.db.loggers, this.db.scanEvents, async () => {
      await this.db.loggers.bulkPut(c.loggers);
      await this.db.scanEvents.bulkPut(c.events);
    });
    this.notify();
  }
  getScanEvents() { return this.db.scanEvents.toArray(); }
  getUnsyncedEvents() { return this.db.scanEvents.filter((e) => !e.syncedAt).toArray(); }
  async markSynced(ids: string[], at: string) {
    await this.db.scanEvents.where('id').anyOf(ids).modify({ syncedAt: at });
    this.notify();
  }

  async isEmpty() { return (await this.db.loggers.count()) === 0; }
  async replaceAll(d: SeedData) {
    const { db } = this;
    await db.transaction('rw', [db.customers, db.halls, db.mappings, db.loggers, db.scanEvents], async () => {
      await Promise.all([db.customers.clear(), db.halls.clear(), db.mappings.clear(), db.loggers.clear(), db.scanEvents.clear()]);
      await db.customers.bulkPut(d.customers);
      await db.halls.bulkPut(d.halls);
      await db.mappings.bulkPut(d.mappings);
      await db.loggers.bulkPut(d.loggers);
      await db.scanEvents.bulkPut(d.events);
    });
    this.notify();
  }
}
