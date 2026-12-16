// Position proposal: turns a hall drawing + rules into numbered positions.
import type { PositionRules } from '../config/positionRules';
import type { Hall, Height, Position, Rack } from './types';
import { HEIGHTS } from './types';

interface Point { x: number; y: number; heights: Height[] }

const round = (v: number) => Math.round(v * 10) / 10;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

export function insideRack(p: { x: number; y: number }, r: Rack, pad = 0): boolean {
  return p.x >= r.x - pad && p.x <= r.x + r.widthM + pad && p.y >= r.y - pad && p.y <= r.y + r.depthM + pad;
}

/** Points along the long axis of a rack, evenly spread, at least one. */
export function rackPoints(r: Rack, spacingM: number): { x: number; y: number }[] {
  const horizontal = r.widthM >= r.depthM;
  const len = horizontal ? r.widthM : r.depthM;
  const n = Math.max(1, Math.ceil(len / Math.max(0.1, spacingM)));
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    out.push(horizontal ? { x: r.x + t * r.widthM, y: r.y + r.depthM / 2 } : { x: r.x + r.widthM / 2, y: r.y + t * r.depthM });
  }
  return out;
}

function gridAxis(length: number, margin: number, spacing: number): number[] {
  const usable = length - 2 * margin;
  if (usable <= 0) return [length / 2];
  // spacing is a maximum: points are spread evenly, never further apart than `spacing`
  const n = Math.max(1, Math.ceil(usable / Math.max(0.1, spacing)) + 1);
  if (n === 1) return [length / 2];
  const step = usable / (n - 1);
  return Array.from({ length: n }, (_, i) => margin + i * step);
}

export function codeFor(n: number, total: number): string {
  return 'P' + String(n).padStart(Math.max(2, String(total).length), '0');
}

/** Sort reading order (front to back, left to right), heights laag→hoog, and number P01…  */
export function numberPositions(points: { x: number; y: number; height: Height; source: Position['source'] }[]): Position[] {
  const sorted = [...points].sort((a, b) =>
    round(a.y) - round(b.y) || round(a.x) - round(b.x) || HEIGHTS.indexOf(a.height) - HEIGHTS.indexOf(b.height));
  return sorted.map((p, i) => ({ code: codeFor(i + 1, sorted.length), x: round(p.x), y: round(p.y), height: p.height, source: p.source }));
}

export function proposePositions(hall: Pick<Hall, 'widthM' | 'lengthM' | 'racks' | 'fixedPoints'>, rules: PositionRules): Position[] {
  const points: Point[] = [];
  for (const r of hall.racks) {
    if (!rules.rackHeights.length) break;
    for (const p of rackPoints(r, rules.rackPointSpacingM)) points.push({ ...p, heights: rules.rackHeights });
  }
  for (const f of hall.fixedPoints) {
    const heights = rules.fixedPointHeights[f.kind] ?? [];
    if (heights.length) points.push({ x: f.x, y: f.y, heights });
  }
  if (rules.useFloorGrid && rules.floorGridHeights.length) {
    for (const y of gridAxis(hall.lengthM, rules.wallMarginM, rules.gridSpacingM)) {
      for (const x of gridAxis(hall.widthM, rules.wallMarginM, rules.gridSpacingM)) {
        const p = { x, y };
        if (hall.racks.some((r) => insideRack(p, r, 0.5))) continue;
        if (points.some((q) => dist(p, q) < rules.minDistanceM)) continue;
        points.push({ ...p, heights: rules.floorGridHeights });
      }
    }
  }
  return numberPositions(points.flatMap((p) => p.heights.map((height) => ({ x: p.x, y: p.y, height, source: 'auto' as const }))));
}

/** Renumber after manual edits, keeping the same reading order. */
export function renumber(positions: Position[]): Position[] {
  return numberPositions(positions);
}

/** Next free code for a manually added position. */
export function nextCode(positions: Position[]): string {
  const max = positions.reduce((m, p) => Math.max(m, parseInt(p.code.replace(/^P/i, ''), 10) || 0), 0);
  return codeFor(max + 1, Math.max(max + 1, 10));
}

/** Positions at the same spot form one point on the plan (e.g. laag/midden/hoog). */
export function groupByPoint<T extends { x: number; y: number }>(items: T[]): { x: number; y: number; items: T[] }[] {
  const map = new Map<string, { x: number; y: number; items: T[] }>();
  for (const it of items) {
    const k = `${round(it.x)}|${round(it.y)}`;
    if (!map.has(k)) map.set(k, { x: it.x, y: it.y, items: [] });
    map.get(k)!.items.push(it);
  }
  return [...map.values()];
}
