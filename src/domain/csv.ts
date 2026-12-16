// CSV export. Semicolon-separated with a UTF-8 BOM so Dutch Excel opens it correctly.
import type { Logger, ScanEvent } from './types';

function cell(v: unknown): string {
  const s = v === undefined || v === null ? '' : String(v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  const lines = [header, ...rows].map((r) => r.map(cell).join(';'));
  return '﻿' + lines.join('\r\n') + '\r\n';
}

export function scanEventsToCsv(events: ScanEvent[]): string {
  const sorted = [...events].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  return toCsv(
    ['tijdstip', 'type', 'logger', 'klant', 'hal', 'mapping', 'positie', 'hoogte', 'monteur', 'opmerking', 'mapping_id'],
    sorted.map((e) => [
      e.timestamp, e.type, e.loggerNumber, e.customerName, e.hallName, e.mappingLabel,
      e.positionCode, e.height, e.technician, e.note ?? '', e.mappingId,
    ]),
  );
}

export function loggersToCsv(
  loggers: Logger[],
  describe: (l: Logger) => { klant: string; hal: string; mapping: string; hoogte: string },
): string {
  return toCsv(
    ['logger', 'status', 'klant', 'hal', 'mapping', 'positie', 'hoogte', 'sinds'],
    loggers.map((l) => {
      const d = l.status === 'opgehangen' ? describe(l) : { klant: '', hal: '', mapping: '', hoogte: '' };
      return [l.number, l.status, d.klant, d.hal, d.mapping, l.positionCode ?? '', d.hoogte, l.since ?? ''];
    }),
  );
}
