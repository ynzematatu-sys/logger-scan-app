// Pure scan logic: checks (warnings) and plans (what changes) for hanging and
// picking up loggers. No storage here; see ScanService for the glue.
import type { Location, Logger, LoggerStatus, Mapping, Position, ScanEvent } from './types';

export type WarningCode =
  | 'onbekende-logger'
  | 'onbekende-positie'
  | 'al-op-deze-positie'
  | 'al-elders-opgehangen'
  | 'positie-bezet'
  | 'offline'
  | 'status-onbekend'
  | 'niet-opgehangen'
  | 'andere-mapping';

export interface ScanWarning {
  code: WarningCode;
  message: string;
  /** Blocking: the action cannot go ahead. Otherwise the user may confirm. */
  blocking: boolean;
}

export type Locate = (mappingId: string, positionCode: string) => Location;

export function describeLocation(l: Location): string {
  const h = l.height ? ` (${l.height})` : '';
  return `${l.customerName} – ${l.hallName} – ${l.mappingLabel}, positie ${l.positionCode}${h}`;
}

export function normalizeLoggerNumber(input: string): string {
  return input.trim().toUpperCase();
}

/**
 * Reads a logger number from QR content. The QR should hold only the number,
 * but we tolerate whitespace, a prefix ("LOGGER 1023") or a URL ending in the number.
 * Returns undefined when no number can be found.
 */
export function parseLoggerQr(text: string): string | undefined {
  const t = text.trim();
  if (/^\d+$/.test(t)) return t;
  const groups = t.match(/\d{3,}/g);
  return groups ? groups[groups.length - 1] : undefined;
}

/** Accepts "7", "07", "P7", "p07" and returns the matching position of the mapping. */
export function findPosition(mapping: Mapping, input: string): Position | undefined {
  const raw = input.trim().toUpperCase();
  const exact = mapping.positions.find((p) => p.code.toUpperCase() === raw);
  if (exact) return exact;
  const n = parseInt(raw.replace(/^P/, ''), 10);
  if (Number.isNaN(n)) return undefined;
  return mapping.positions.find((p) => parseInt(p.code.replace(/^P/i, ''), 10) === n);
}

/** Checks right after scanning a logger (before a position is chosen). */
export function checkLoggerForHang(args: {
  logger: Logger | undefined;
  scannedNumber: string;
  mappingId: string;
  status: LoggerStatus;
  locate: Locate;
}): ScanWarning[] {
  const { logger, scannedNumber, mappingId, status, locate } = args;
  if (!logger) {
    return [
      {
        code: 'onbekende-logger',
        message: `Logger ${scannedNumber} staat niet in het register.`,
        blocking: true,
      },
    ];
  }
  const warnings: ScanWarning[] = [];
  if (logger.status === 'opgehangen' && logger.mappingId && logger.positionCode) {
    const where = describeLocation(locate(logger.mappingId, logger.positionCode));
    const sameMapping = logger.mappingId === mappingId;
    warnings.push({
      code: 'al-elders-opgehangen',
      message: sameMapping
        ? `Logger ${logger.number} hangt al in deze mapping op positie ${logger.positionCode}. Doorgaan verplaatst hem.`
        : `Logger ${logger.number} staat nog geregistreerd op: ${where}. Doorgaan meldt hem daar af.`,
      blocking: false,
    });
  }
  if (status.state === 'offline') {
    warnings.push({
      code: 'offline',
      message: `Logger ${logger.number} stuurt geen data (offline).`,
      blocking: false,
    });
  } else if (status.state === 'onbekend') {
    warnings.push({
      code: 'status-onbekend',
      message: `Status van logger ${logger.number} is onbekend (geen verbinding met de databron?).`,
      blocking: false,
    });
  }
  return warnings;
}

/** Checks once the position is chosen. */
export function checkPositionForHang(args: {
  logger: Logger;
  mapping: Mapping;
  positionCode: string;
  occupant: Logger | undefined;
}): ScanWarning[] {
  const { logger, mapping, positionCode, occupant } = args;
  if (!mapping.positions.some((p) => p.code === positionCode)) {
    return [
      {
        code: 'onbekende-positie',
        message: `Positie ${positionCode} bestaat niet in deze mapping.`,
        blocking: true,
      },
    ];
  }
  if (
    logger.status === 'opgehangen' &&
    logger.mappingId === mapping.id &&
    logger.positionCode === positionCode
  ) {
    return [
      {
        code: 'al-op-deze-positie',
        message: `Logger ${logger.number} staat al op positie ${positionCode}. Er is niets gewijzigd.`,
        blocking: true,
      },
    ];
  }
  if (occupant && occupant.number !== logger.number) {
    return [
      {
        code: 'positie-bezet',
        message: `Positie ${positionCode} is al bezet door logger ${occupant.number}. Doorgaan vervangt die logger (hij komt weer op vrij).`,
        blocking: false,
      },
    ];
  }
  return [];
}

export interface Changes {
  loggers: Logger[];
  events: ScanEvent[];
}

type EventBase = Pick<ScanEvent, 'timestamp' | 'technician'>;

function eventAt(
  type: ScanEvent['type'],
  loggerNumber: string,
  loc: Location,
  base: EventBase,
  newId: () => string,
  note?: string,
): ScanEvent {
  return {
    id: newId(),
    type,
    loggerNumber,
    mappingId: loc.mappingId,
    customerId: loc.customerId,
    customerName: loc.customerName,
    hallId: loc.hallId,
    hallName: loc.hallName,
    mappingLabel: loc.mappingLabel,
    positionCode: loc.positionCode,
    height: loc.height,
    timestamp: base.timestamp,
    technician: base.technician,
    ...(note ? { note } : {}),
  };
}

/**
 * What changes when a logger is hung (after the user confirmed any warnings).
 * - a logger still registered elsewhere is signed off there first;
 * - a logger already on the target position is freed (replaced).
 */
export function planHang(args: {
  logger: Logger;
  mappingId: string;
  positionCode: string;
  occupant: Logger | undefined;
  locate: Locate;
  timestamp: string;
  technician: string;
  newId: () => string;
}): Changes {
  const { logger, mappingId, positionCode, occupant, locate, newId } = args;
  const base = { timestamp: args.timestamp, technician: args.technician };
  const loggers: Logger[] = [];
  const events: ScanEvent[] = [];

  if (logger.status === 'opgehangen' && logger.mappingId && logger.positionCode) {
    events.push(
      eventAt('ophalen', logger.number, locate(logger.mappingId, logger.positionCode), base, newId,
        'automatisch afgemeld: elders opnieuw opgehangen'),
    );
  }
  if (occupant && occupant.number !== logger.number) {
    loggers.push({ number: occupant.number, status: 'vrij' });
    events.push(
      eventAt('ophalen', occupant.number, locate(mappingId, positionCode), base, newId,
        `vervangen door logger ${logger.number}`),
    );
  }
  loggers.push({
    number: logger.number,
    status: 'opgehangen',
    mappingId,
    positionCode,
    since: args.timestamp,
  });
  events.push(eventAt('ophangen', logger.number, locate(mappingId, positionCode), base, newId));
  return { loggers, events };
}

export function checkPickup(args: {
  logger: Logger | undefined;
  scannedNumber: string;
  mappingId: string;
  locate: Locate;
}): ScanWarning[] {
  const { logger, scannedNumber, mappingId, locate } = args;
  if (!logger) {
    return [
      {
        code: 'onbekende-logger',
        message: `Logger ${scannedNumber} staat niet in het register.`,
        blocking: true,
      },
    ];
  }
  if (logger.status !== 'opgehangen' || !logger.mappingId || !logger.positionCode) {
    return [
      {
        code: 'niet-opgehangen',
        message: `Logger ${logger.number} staat al als vrij in het register (al opgehaald?).`,
        blocking: true,
      },
    ];
  }
  if (logger.mappingId !== mappingId) {
    return [
      {
        code: 'andere-mapping',
        message: `Logger ${logger.number} hoort bij een andere mapping: ${describeLocation(
          locate(logger.mappingId, logger.positionCode),
        )}. Toch ophalen?`,
        blocking: false,
      },
    ];
  }
  return [];
}

export function planPickup(args: {
  logger: Logger;
  locate: Locate;
  timestamp: string;
  technician: string;
  newId: () => string;
}): Changes {
  const { logger, locate, newId } = args;
  if (!logger.mappingId || !logger.positionCode) return { loggers: [], events: [] };
  const base = { timestamp: args.timestamp, technician: args.technician };
  return {
    loggers: [{ number: logger.number, status: 'vrij' }],
    events: [
      eventAt('ophalen', logger.number, locate(logger.mappingId, logger.positionCode), base, newId),
    ],
  };
}

export interface PositionRow {
  position: Position;
  logger?: Logger;
  status?: LoggerStatus;
}

export interface MappingSummary {
  rows: PositionRow[];
  total: number;
  filled: number;
  empty: number;
  offline: string[]; // logger numbers hung in this mapping that are not online
  readyToLeave: boolean;
}

/** Overview per mapping. "Klaar om te vertrekken" only if every position is filled and online. */
export function summarizeMapping(
  mapping: Mapping,
  loggersInMapping: Logger[],
  statuses: Record<string, LoggerStatus>,
): MappingSummary {
  const byPos = new Map<string, Logger>();
  for (const l of loggersInMapping) {
    if (l.status === 'opgehangen' && l.mappingId === mapping.id && l.positionCode) {
      byPos.set(l.positionCode, l);
    }
  }
  const rows = mapping.positions.map((position) => {
    const logger = byPos.get(position.code);
    return { position, logger, status: logger ? statuses[logger.number] : undefined };
  });
  const filled = rows.filter((r) => r.logger).length;
  const offline = rows
    .filter((r) => r.logger && r.status?.state !== 'online')
    .map((r) => r.logger!.number);
  return {
    rows,
    total: rows.length,
    filled,
    empty: rows.length - filled,
    offline,
    readyToLeave: rows.length > 0 && filled === rows.length && offline.length === 0,
  };
}
