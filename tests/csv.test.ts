import { describe, expect, it } from 'vitest';
import { toCsv } from '../src/domain/csv';
import { buildSeed } from '../src/data/seed';
import { scanEventsToCsv } from '../src/domain/csv';

describe('csv', () => {
  it('gebruikt ; en ontsnapt bijzondere tekens', () => {
    const csv = toCsv(['a', 'b'], [['x;y', 'zeg "hoi"']]);
    expect(csv).toBe('﻿a;b\r\n"x;y";"zeg ""hoi"""\r\n');
  });
  it('exporteert de scans uit de seed', () => {
    const csv = scanEventsToCsv(buildSeed(2026).events);
    const lines = csv.trim().split('\r\n');
    expect(lines[0]).toContain('tijdstip;type;logger;klant;hal');
    expect(lines).toHaveLength(19); // header + 18 demo scans
  });
});
