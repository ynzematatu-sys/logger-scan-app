import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryRepository } from '../src/data/memoryRepository';
import { buildSeed } from '../src/data/seed';
import { ScanService } from '../src/services/scanService';
import { findPosition, summarizeMapping } from '../src/domain/scanning';
import type { LoggerStatus } from '../src/domain/types';

const ONLINE: LoggerStatus = { state: 'online' };
const OFFLINE: LoggerStatus = { state: 'offline' };
const M = 'm-farma-a-w'; // empty mapping in the seed
const M2 = 'm-log-1-z';

let repo: MemoryRepository;
let svc: ScanService;

beforeEach(async () => {
  repo = new MemoryRepository();
  await repo.replaceAll(buildSeed(2026));
  let i = 0;
  svc = new ScanService(repo, () => '2026-12-16T10:00:00.000Z', () => `t-${++i}`);
});

const hang = (loggerNumber: string, positionCode: string, extra: Partial<Parameters<ScanService['hang']>[0]> = {}) =>
  svc.hang({ loggerNumber, mappingId: M, positionCode, technician: 'Test', status: ONLINE, ...extra });

describe('ophangen', () => {
  it('zet een vrije logger op opgehangen en logt de scan', async () => {
    const r = await hang('1001', 'P01');
    expect(r.done).toBe(true);
    const l = await repo.getLogger('1001');
    expect(l).toMatchObject({ status: 'opgehangen', mappingId: M, positionCode: 'P01' });
    const ev = (await repo.getScanEvents()).filter((e) => e.loggerNumber === '1001');
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({
      type: 'ophangen', customerName: 'Voorbeeld Farma BV', hallName: 'Hal A (koelcel)',
      positionCode: 'P01', height: (await repo.getMapping(M))!.positions[0].height, technician: 'Test', timestamp: '2026-12-16T10:00:00.000Z',
    });
  });

  it('dubbele scan op dezelfde positie wijzigt niets', async () => {
    await hang('1001', 'P01');
    const before = (await repo.getScanEvents()).length;
    const r = await hang('1001', 'P01');
    expect(r.done).toBe(false);
    expect(r.warnings.map((w) => w.code)).toContain('al-op-deze-positie');
    expect(r.warnings.find((w) => w.code === 'al-op-deze-positie')!.blocking).toBe(true);
    expect((await repo.getScanEvents()).length).toBe(before);
  });

  it('onbekende logger wordt geweigerd', async () => {
    const r = await hang('9999', 'P01');
    expect(r).toMatchObject({ done: false, needsConfirmation: false });
    expect(r.warnings[0].code).toBe('onbekende-logger');
  });

  it('waarschuwt als de logger al elders hangt en meldt hem daar af na bevestiging', async () => {
    const m2pos = (await repo.getMapping(M2))!.positions[4].code;
    expect((await svc.hang({ loggerNumber: '1002', mappingId: M2, positionCode: m2pos, technician: 'Test', status: ONLINE })).done).toBe(true);
    const r1 = await hang('1002', 'P02');
    expect(r1).toMatchObject({ done: false, needsConfirmation: true });
    expect(r1.warnings.map((w) => w.code)).toEqual(['al-elders-opgehangen']);

    const r2 = await hang('1002', 'P02', { confirmed: true });
    expect(r2.done).toBe(true);
    expect(await repo.getLogger('1002')).toMatchObject({ mappingId: M, positionCode: 'P02' });
    const ev = (await repo.getScanEvents()).filter((e) => e.loggerNumber === '1002').map((e) => [e.type, e.mappingId]);
    expect(ev).toEqual([['ophangen', M2], ['ophalen', M2], ['ophangen', M]]);
  });

  it('waarschuwt bij een bezette positie en zet de vorige logger op vrij', async () => {
    await hang('1003', 'P03');
    const r1 = await hang('1004', 'P03');
    expect(r1.warnings.map((w) => w.code)).toEqual(['positie-bezet']);
    expect(r1.done).toBe(false);
    await hang('1004', 'P03', { confirmed: true });
    expect((await repo.getLogger('1003'))!.status).toBe('vrij');
    expect(await repo.getLogger('1004')).toMatchObject({ status: 'opgehangen', positionCode: 'P03' });
  });

  it('waarschuwt bij een offline logger maar laat ophangen toe na bevestiging', async () => {
    const r1 = await hang('1005', 'P04', { status: OFFLINE });
    expect(r1).toMatchObject({ done: false, needsConfirmation: true });
    expect(r1.warnings.map((w) => w.code)).toEqual(['offline']);
    expect((await hang('1005', 'P04', { status: OFFLINE, confirmed: true })).done).toBe(true);
  });

  it('onbekende positie wordt geweigerd', async () => {
    const r = await hang('1006', 'P99');
    expect(r.warnings.map((w) => w.code)).toEqual(['onbekende-positie']);
  });
});

describe('ophalen', () => {
  it('zet de logger terug op vrij en logt de scan met de oude positie', async () => {
    await hang('1010', 'P07');
    const r = await svc.pickup({ loggerNumber: '1010', mappingId: M, technician: 'Test' });
    expect(r.done).toBe(true);
    const l = await repo.getLogger('1010');
    expect(l).toEqual({ number: '1010', status: 'vrij' });
    const last = (await repo.getScanEvents()).filter((e) => e.loggerNumber === '1010').pop()!;
    expect(last).toMatchObject({ type: 'ophalen', positionCode: 'P07', mappingId: M });
  });

  it('dubbele scan bij ophalen wordt geweigerd', async () => {
    await hang('1011', 'P08');
    await svc.pickup({ loggerNumber: '1011', mappingId: M, technician: 'Test' });
    const r = await svc.pickup({ loggerNumber: '1011', mappingId: M, technician: 'Test' });
    expect(r).toMatchObject({ done: false, needsConfirmation: false });
    expect(r.warnings[0].code).toBe('niet-opgehangen');
  });

  it('vraagt bevestiging als de logger bij een andere mapping hoort', async () => {
    await hang('1012', 'P09');
    const r = await svc.pickup({ loggerNumber: '1012', mappingId: M2, technician: 'Test' });
    expect(r).toMatchObject({ done: false, needsConfirmation: true });
    expect(r.warnings[0].code).toBe('andere-mapping');
  });
});

describe('overzicht per mapping', () => {
  it('is pas klaar om te vertrekken als alles gevuld en online is', async () => {
    const mapping = (await repo.getMapping(M))!;
    const codes = mapping.positions.map((p) => p.code);
    for (const [i, code] of codes.entries()) await hang(String(1200 + i), code);

    const loggers = await repo.getLoggersInMapping(M);
    const allOnline = Object.fromEntries(loggers.map((l) => [l.number, ONLINE]));
    expect(summarizeMapping(mapping, loggers, allOnline).readyToLeave).toBe(true);

    const oneOffline = { ...allOnline, '1200': OFFLINE };
    const s = summarizeMapping(mapping, loggers, oneOffline);
    expect(s.readyToLeave).toBe(false);
    expect(s.offline).toEqual(['1200']);

    await svc.pickup({ loggerNumber: '1201', mappingId: M, technician: 'Test' });
    const s2 = summarizeMapping(mapping, await repo.getLoggersInMapping(M), allOnline);
    expect(s2).toMatchObject({ filled: codes.length - 1, empty: 1, readyToLeave: false });
  });
});

describe('positie intoetsen', () => {
  it('accepteert 7, 07, P7 en p07', async () => {
    const mapping = (await repo.getMapping(M))!;
    for (const input of ['7', '07', 'P7', 'p07']) expect(findPosition(mapping, input)?.code).toBe('P07');
    expect(findPosition(mapping, 'x')).toBeUndefined();
  });
});

describe('QR-inhoud lezen', () => {
  it('leest het loggernummer, ook met spaties, prefix of URL', async () => {
    const { parseLoggerQr } = await import('../src/domain/scanning');
    expect(parseLoggerQr('1023')).toBe('1023');
    expect(parseLoggerQr(' 1023\n')).toBe('1023');
    expect(parseLoggerQr('LOGGER 1023')).toBe('1023');
    expect(parseLoggerQr('https://example.com/l/1023')).toBe('1023');
    expect(parseLoggerQr('hallo')).toBeUndefined();
  });
});
