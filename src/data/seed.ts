// Fictitious demo data: 400 loggers (1001–1400), a few example customers and halls.
// NOT real customers. Positions here are a simple placeholder layout; the
// rule-based position proposal comes with the floor plan editor (step 3).
import type { Customer, Hall, Logger, Mapping, Position } from '../domain/types';
import { HEIGHTS, mappingLabel } from '../domain/types';
import { planHang } from '../domain/scanning';
import type { Repository, SeedData } from './repository';
import { makeLocate } from '../services/scanService';

export const FIRST_LOGGER = 1001;
export const LAST_LOGGER = 1400;

/** Points spread over the hall, each with three heights (laag/midden/hoog). */
function placeholderPositions(widthM: number, lengthM: number, points: number): Position[] {
  const cols = Math.ceil(Math.sqrt(points * (widthM / lengthM)));
  const rows = Math.ceil(points / cols);
  const out: Position[] = [];
  let n = 1;
  for (let i = 0; i < points; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const x = Math.round(((c + 0.5) * widthM) / cols * 10) / 10;
    const y = Math.round(((r + 0.5) * lengthM) / rows * 10) / 10;
    for (const height of HEIGHTS) {
      out.push({ code: 'P' + String(n++).padStart(2, '0'), x, y, height, source: 'auto' });
    }
  }
  return out;
}

export function buildSeed(year = new Date().getFullYear()): SeedData {
  const customers: Customer[] = [
    { id: 'c-farma', name: 'Voorbeeld Farma BV' },
    { id: 'c-logistiek', name: 'Demo Logistiek' },
    { id: 'c-groothandel', name: 'Testklant Groothandel' },
  ];
  const hall = (id: string, customerId: string, name: string, w: number, l: number, points: number): Hall => ({
    id, customerId, name, widthM: w, lengthM: l, racks: [], fixedPoints: [],
    positions: placeholderPositions(w, l, points),
  });
  const halls: Hall[] = [
    hall('h-farma-a', 'c-farma', 'Hal A (koelcel)', 20, 12, 4),
    hall('h-farma-b', 'c-farma', 'Hal B (magazijn)', 60, 40, 10),
    hall('h-log-1', 'c-logistiek', 'Hal 1', 80, 50, 12),
    hall('h-groot-exp', 'c-groothandel', 'Expeditiehal', 40, 25, 6),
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

