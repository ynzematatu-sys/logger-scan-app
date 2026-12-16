// Fictitious demo data: 400 loggers (1001–1400), a few example customers and halls.
// NOT real customers. Positions come from the proposal with the default
// (placeholder) rules in src/config/positionRules.ts.
import type { Customer, FixedPoint, Hall, Logger, Mapping, Rack } from '../domain/types';
import { mappingLabel } from '../domain/types';
import { proposePositions } from '../domain/positions';
import { DEFAULT_POSITION_RULES } from '../config/positionRules';
import { planHang } from '../domain/scanning';
import type { Repository, SeedData } from './repository';
import { makeLocate } from '../services/scanService';

export const FIRST_LOGGER = 1001;
export const LAST_LOGGER = 1400;

export function buildSeed(year = new Date().getFullYear()): SeedData {
  const customers: Customer[] = [
    { id: 'c-farma', name: 'Voorbeeld Farma BV' },
    { id: 'c-logistiek', name: 'Demo Logistiek' },
    { id: 'c-groothandel', name: 'Testklant Groothandel' },
  ];
  let rid = 0;
  const racks = (n: number, x: number, y0: number, w: number, d: number, gap: number): Rack[] =>
    Array.from({ length: n }, (_, i) => ({ id: `r${++rid}`, label: String.fromCharCode(65 + i), x, y: y0 + i * gap, widthM: w, depthM: d }));
  const fp = (kind: FixedPoint['kind'], x: number, y: number): FixedPoint => ({ id: `f${++rid}`, kind, x, y });
  const hall = (id: string, customerId: string, name: string, w: number, l: number, rs: Rack[], fps: FixedPoint[]): Hall => {
    const h = { id, customerId, name, widthM: w, lengthM: l, racks: rs, fixedPoints: fps, positions: [] as Hall['positions'] };
    h.positions = proposePositions(h, DEFAULT_POSITION_RULES);
    return h;
  };
  const halls: Hall[] = [
    hall('h-farma-a', 'c-farma', 'Hal A (koelcel)', 20, 12, racks(2, 2, 3, 16, 1.2, 5), [fp('koelunit', 10, 0.5), fp('deur', 0.3, 6)]),
    hall('h-farma-b', 'c-farma', 'Hal B (magazijn)', 60, 40, racks(5, 5, 5, 45, 1.5, 7),
      [fp('deur', 59.7, 20), fp('deur', 59.7, 34), fp('dak', 30, 20), fp('koelunit', 0.5, 20)]),
    hall('h-log-1', 'c-logistiek', 'Hal 1', 80, 50, racks(6, 8, 6, 55, 1.2, 7),
      [fp('deur', 40, 49.7), fp('dak', 20, 25), fp('dak', 60, 25)]),
    hall('h-groot-exp', 'c-groothandel', 'Expeditiehal', 40, 25, racks(2, 4, 4, 20, 1.2, 8), [fp('deur', 39.7, 12)]),
  ];
  const mapping = (id: string, h: Hall, season: Mapping['season']): Mapping => ({
    id, customerId: h.customerId, hallId: h.id, season, year,
    positions: structuredClone(h.positions), createdAt: new Date(year, 0, 1).toISOString(),
  });
  const mappings: Mapping[] = [
    mapping('m-farma-a-w', halls[0], 'winter'),
    mapping('m-farma-b-w', halls[1], 'winter'),
    mapping('m-log-1-z', halls[2], 'zomer'),
  ];
  const loggers: Logger[] = [];
  for (let n = FIRST_LOGGER; n <= LAST_LOGGER; n++) loggers.push({ number: String(n), status: 'vrij' });

  // Pre-hang part of one mapping, so the overview and register show something.
  const data: SeedData = { customers, halls, mappings, loggers, events: [] };
  const locate = makeLocate(data);
  const byNumber = new Map(loggers.map((l) => [l.number, l]));
  const demo = mappings[1];
  let seq = 0;
  demo.positions.slice(0, 18).forEach((p, i) => {
    const logger = byNumber.get(String(1101 + i))!;
    const ts = new Date(Date.now() - (60 - i) * 60_000).toISOString();
    const c = planHang({
      logger, mappingId: demo.id, positionCode: p.code, occupant: undefined, locate,
      timestamp: ts, technician: 'Demo-monteur', newId: () => `seed-${++seq}`,
    });
    for (const l of c.loggers) byNumber.set(l.number, l);
    data.events.push(...c.events);
  });
  data.loggers = [...byNumber.values()];
  return data;
}

export async function resetToSeed(repo: Repository): Promise<void> {
  await repo.replaceAll(buildSeed());
}

export async function seedIfEmpty(repo: Repository): Promise<void> {
  if (await repo.isEmpty()) await resetToSeed(repo);
}

export const describeMapping = (m: Mapping, customers: Customer[], halls: Hall[]): string => {
  const c = customers.find((x) => x.id === m.customerId)?.name ?? '?';
  const h = halls.find((x) => x.id === m.hallId)?.name ?? '?';
  return `${c} – ${h} – ${mappingLabel(m)}`;
};

