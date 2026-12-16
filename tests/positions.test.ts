import { describe, expect, it } from 'vitest';
import { DEFAULT_POSITION_RULES, type PositionRules } from '../src/config/positionRules';
import { groupByPoint, insideRack, nextCode, proposePositions, renumber } from '../src/domain/positions';
import type { Hall, Rack } from '../src/domain/types';

const rules = (o: Partial<PositionRules> = {}): PositionRules => ({ ...structuredClone(DEFAULT_POSITION_RULES), ...o });
const hall = (o: Partial<Hall> = {}) => ({ widthM: 20, lengthM: 10, racks: [], fixedPoints: [], ...o });
const rack: Rack = { id: 'r1', label: 'A', x: 2, y: 4, widthM: 16, depthM: 1.2 };

describe('positievoorstel', () => {
  it('lege hal: raster op de open vloer, binnen de marges', () => {
    const p = proposePositions(hall(), rules({ gridSpacingM: 5, wallMarginM: 1, floorGridHeights: ['midden'] }));
    // x: 1..19 in stappen van ≤5 m → 5 punten; y: 1..9 → 3 punten
    expect(p).toHaveLength(15);
    const xs = [...new Set(p.map((q) => q.x))].sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeLessThanOrEqual(5);
    for (const pos of p) {
      expect(pos.x).toBeGreaterThanOrEqual(1); expect(pos.x).toBeLessThanOrEqual(19);
      expect(pos.y).toBeGreaterThanOrEqual(1); expect(pos.y).toBeLessThanOrEqual(9);
      expect(pos.height).toBe('midden');
    }
  });

  it('stelling: punten langs de lange kant, elk met alle ingestelde hoogtes', () => {
    const p = proposePositions(hall({ racks: [rack] }), rules({ useFloorGrid: false, rackPointSpacingM: 8 }));
    // 16 m / 8 m = 2 punten × 3 hoogtes
    expect(p).toHaveLength(6);
    const points = groupByPoint(p);
    expect(points).toHaveLength(2);
    for (const pt of points) expect(pt.items.map((x) => x.height)).toEqual(['laag', 'midden', 'hoog']);
  });

  it('geen rasterpunten in een stelling of te dicht bij een ander punt', () => {
    const r = rules({ gridSpacingM: 2, minDistanceM: 1.5 });
    const p = proposePositions(hall({ racks: [rack] }), r);
    const grid = p.filter((x) => x.height === 'midden' && !groupByPoint(p).find((g) => g.x === x.x && g.y === x.y && g.items.length > 1));
    expect(grid.length).toBeGreaterThan(0);
    for (const g of grid) expect(insideRack(g, rack, 0.5)).toBe(false);
  });

  it('vaste punten krijgen de hoogtes van hun soort', () => {
    const p = proposePositions(
      hall({ fixedPoints: [{ id: 'f1', kind: 'dak', x: 10, y: 5 }, { id: 'f2', kind: 'deur', x: 0.5, y: 5 }] }),
      rules({ useFloorGrid: false, fixedPointHeights: { deur: ['laag', 'midden'], koelunit: [], dak: ['hoog'], overig: [] } }),
    );
    expect(p.map((x) => [x.x, x.height])).toEqual([[0.5, 'laag'], [0.5, 'midden'], [10, 'hoog']]);
  });

  it('nummert uniek en oplopend: P01, P02 …', () => {
    const p = proposePositions(hall({ racks: [rack] }), rules({ gridSpacingM: 4 }));
    const codes = p.map((x) => x.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes[0]).toBe('P01');
    expect(codes[codes.length - 1]).toBe(`P${String(codes.length).padStart(2, '0')}`);
    expect(p.every((x) => x.source === 'auto')).toBe(true);
  });

  it('aantal posities = aantal benodigde loggers; hernummeren na verwijderen sluit gaten', () => {
    const p = proposePositions(hall({ racks: [rack] }), rules({ useFloorGrid: false, rackPointSpacingM: 8 }));
    const without = p.filter((x) => x.code !== 'P02');
    expect(without.map((x) => x.code)).not.toContain('P02');
    expect(renumber(without).map((x) => x.code)).toEqual(['P01', 'P02', 'P03', 'P04', 'P05']);
    expect(nextCode(without)).toBe('P07');
  });
});
