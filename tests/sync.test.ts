import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryRepository } from '../src/data/memoryRepository';
import { buildSeed } from '../src/data/seed';
import { ScanService } from '../src/services/scanService';
import { SyncService } from '../src/sync/syncService';
import { MockSyncTarget } from '../src/sync/mockSyncTarget';

class MapStore { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } }

let repo: MemoryRepository, target: MockSyncTarget, online: boolean, sync: SyncService, scans: ScanService;

beforeEach(async () => {
  repo = new MemoryRepository();
  await repo.replaceAll(buildSeed(2026)); // 18 demo scans, not yet synced
  target = new MockSyncTarget(new MapStore(), 0);
  online = true;
  sync = new SyncService(repo, target, () => online, () => '2026-12-16T12:00:00.000Z', 5);
  scans = new ScanService(repo);
});

describe('synchronisatie (wachtrij)', () => {
  it('stuurt alle openstaande scans in batches en markeert ze', async () => {
    await sync.syncNow();
    expect(target.receivedCount()).toBe(18);
    expect(await repo.getUnsyncedEvents()).toHaveLength(0);
    expect(sync.getState()).toMatchObject({ pending: 0, lastSyncAt: '2026-12-16T12:00:00.000Z' });
  });

  it('zonder verbinding: scannen werkt, scans blijven in de wachtrij', async () => {
    online = false;
    const r = await scans.hang({ loggerNumber: '1001', mappingId: 'm-farma-a-w', positionCode: 'P01', technician: 'T', status: { state: 'online' } });
    expect(r.done).toBe(true);
    await sync.syncNow();
    expect(target.receivedCount()).toBe(0);
    expect(sync.getState().pending).toBe(19);

    online = true;
    await sync.syncNow();
    expect(target.receivedCount()).toBe(19);
    expect(sync.getState().pending).toBe(0);
  });

  it('server onbereikbaar: niets gaat verloren, foutmelding, later alsnog verstuurd', async () => {
    target.reachable = false;
    await sync.syncNow();
    expect(sync.getState()).toMatchObject({ pending: 18, lastError: 'Nep-server niet bereikbaar' });
    target.reachable = true;
    await sync.syncNow();
    expect(sync.getState()).toMatchObject({ pending: 0, lastError: undefined });
  });

  it('dubbel versturen is onschadelijk (idempotent op id)', async () => {
    const events = await repo.getUnsyncedEvents();
    await target.pushEvents(events);
    await sync.syncNow();
    expect(target.receivedCount()).toBe(18);
  });

  it('gelijktijdige aanroepen lopen één keer', async () => {
    await Promise.all([sync.syncNow(), sync.syncNow(), sync.syncNow()]);
    expect(target.receivedCount()).toBe(18);
  });
});
