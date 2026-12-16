// In-memory repository, used by the tests.
import type { Customer, Hall, Logger, Mapping, ScanEvent } from '../domain/types';
import type { Changes } from '../domain/scanning';
import { BaseRepository, type Repository, type SeedData } from './repository';

const clone = <T,>(v: T): T => structuredClone(v);

export class MemoryRepository extends BaseRepository implements Repository {
  private customers = new Map<string, Customer>();
  private halls = new Map<string, Hall>();
  private mappings = new Map<string, Mapping>();
  private loggers = new Map<string, Logger>();
  private events = new Map<string, ScanEvent>();

  async getCustomers() { return [...this.customers.values()].map(clone); }
  async saveCustomer(c: Customer) { this.customers.set(c.id, clone(c)); this.notify(); }
  async getHalls() { return [...this.halls.values()].map(clone); }
  async getHall(id: string) { const h = this.halls.get(id); return h && clone(h); }
  async saveHall(h: Hall) { this.halls.set(h.id, clone(h)); this.notify(); }
  async getMappings() { return [...this.mappings.values()].map(clone); }
  async getMapping(id: string) { const m = this.mappings.get(id); return m && clone(m); }
  async saveMapping(m: Mapping) { this.mappings.set(m.id, clone(m)); this.notify(); }

  async getLoggers() {
    return [...this.loggers.values()].map(clone).sort((a, b) => a.number.localeCompare(b.number, 'nl', { numeric: true }));
  }
  async getLogger(n: string) { const l = this.loggers.get(n); return l && clone(l); }
  async getLoggersInMapping(mappingId: string) {
    return [...this.loggers.values()].filter((l) => l.mappingId === mappingId).map(clone);
  }

  async applyChanges(c: Changes) {
    for (const l of c.loggers) this.loggers.set(l.number, clone(l));
    for (const e of c.events) this.events.set(e.id, clone(e));
    this.notify();
  }
  async getScanEvents() { return [...this.events.values()].map(clone); }
  async getUnsyncedEvents() { return [...this.events.values()].filter((e) => !e.syncedAt).map(clone); }
  async markSynced(ids: string[], at: string) {
    for (const id of ids) { const e = this.events.get(id); if (e) e.syncedAt = at; }
    this.notify();
  }

  async isEmpty() { return this.loggers.size === 0; }
  async replaceAll(d: SeedData) {
    this.customers = new Map(d.customers.map((x) => [x.id, clone(x)]));
    this.halls = new Map(d.halls.map((x) => [x.id, clone(x)]));
    this.mappings = new Map(d.mappings.map((x) => [x.id, clone(x)]));
    this.loggers = new Map(d.loggers.map((x) => [x.number, clone(x)]));
    this.events = new Map(d.events.map((x) => [x.id, clone(x)]));
    this.notify();
  }
}
