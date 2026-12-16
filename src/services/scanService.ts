// Glue between the pure scan logic, the repository and the status source.
import type { Customer, Hall, Location, LoggerStatus, Mapping } from '../domain/types';
import { mappingLabel } from '../domain/types';
import {
  checkLoggerForHang, checkPickup, checkPositionForHang, normalizeLoggerNumber,
  planHang, planPickup, type Locate, type ScanWarning,
} from '../domain/scanning';
import { newId as defaultNewId } from '../domain/ids';
import type { Repository } from '../data/repository';

export function makeLocate(data: { customers: Customer[]; halls: Hall[]; mappings: Mapping[] }): Locate {
  return (mappingId, positionCode): Location => {
    const m = data.mappings.find((x) => x.id === mappingId);
    const h = data.halls.find((x) => x.id === m?.hallId);
    const c = data.customers.find((x) => x.id === m?.customerId);
    const p = m?.positions.find((x) => x.code === positionCode);
    return {
      mappingId,
      mappingLabel: m ? mappingLabel(m) : '?',
      customerId: c?.id ?? '',
      customerName: c?.name ?? '?',
      hallId: h?.id ?? '',
      hallName: h?.name ?? '?',
      positionCode,
      height: p?.height ?? '',
    };
  };
}

export type ActionResult =
  | { done: true; warnings: ScanWarning[]; message: string }
  | { done: false; warnings: ScanWarning[]; needsConfirmation: boolean };

export class ScanService {
  constructor(
    private repo: Repository,
    private now: () => string = () => new Date().toISOString(),
    private newId: () => string = defaultNewId,
  ) {}

  private async locate(): Promise<Locate> {
    const [customers, halls, mappings] = await Promise.all([
      this.repo.getCustomers(), this.repo.getHalls(), this.repo.getMappings(),
    ]);
    return makeLocate({ customers, halls, mappings });
  }

  /** Step 1 of hanging: the logger was scanned. */
  async checkLogger(rawNumber: string, mappingId: string, status: LoggerStatus): Promise<ScanWarning[]> {
    const number = normalizeLoggerNumber(rawNumber);
    const logger = await this.repo.getLogger(number);
    return checkLoggerForHang({ logger, scannedNumber: number, mappingId, status, locate: await this.locate() });
  }

  /** Step 2 of hanging: the position was chosen. */
  async checkPosition(rawNumber: string, mappingId: string, positionCode: string): Promise<ScanWarning[]> {
    const logger = await this.repo.getLogger(normalizeLoggerNumber(rawNumber));
    const mapping = await this.repo.getMapping(mappingId);
    if (!logger || !mapping) return [];
    const occupant = await this.occupant(mappingId, positionCode);
    return checkPositionForHang({ logger, mapping, positionCode, occupant });
  }

  private async occupant(mappingId: string, positionCode: string) {
    const inMapping = await this.repo.getLoggersInMapping(mappingId);
    return inMapping.find((l) => l.status === 'opgehangen' && l.positionCode === positionCode);
  }

  /** Hang a logger. Without `confirmed`, any warning stops the action so the user can decide. */
  async hang(args: {
    loggerNumber: string; mappingId: string; positionCode: string;
    technician: string; status: LoggerStatus; confirmed?: boolean;
  }): Promise<ActionResult> {
    const number = normalizeLoggerNumber(args.loggerNumber);
    const warnings = [
      ...(await this.checkLogger(number, args.mappingId, args.status)),
      ...(await this.checkPosition(number, args.mappingId, args.positionCode)),
    ];
    if (warnings.some((w) => w.blocking)) return { done: false, warnings, needsConfirmation: false };
    if (warnings.length > 0 && !args.confirmed) return { done: false, warnings, needsConfirmation: true };

    const logger = (await this.repo.getLogger(number))!;
    const changes = planHang({
      logger, mappingId: args.mappingId, positionCode: args.positionCode,
      occupant: await this.occupant(args.mappingId, args.positionCode),
      locate: await this.locate(), timestamp: this.now(), technician: args.technician, newId: this.newId,
    });
    await this.repo.applyChanges(changes);
    const ev = changes.events[changes.events.length - 1];
    return {
      done: true, warnings,
      message: `Logger ${number} hangt op ${ev.positionCode}${ev.height ? ` (${ev.height})` : ''}.`,
    };
  }

  async pickup(args: {
    loggerNumber: string; mappingId: string; technician: string; confirmed?: boolean;
  }): Promise<ActionResult> {
    const number = normalizeLoggerNumber(args.loggerNumber);
    const logger = await this.repo.getLogger(number);
    const locate = await this.locate();
    const warnings = checkPickup({ logger, scannedNumber: number, mappingId: args.mappingId, locate });
    if (warnings.some((w) => w.blocking)) return { done: false, warnings, needsConfirmation: false };
    if (warnings.length > 0 && !args.confirmed) return { done: false, warnings, needsConfirmation: true };
    const changes = planPickup({ logger: logger!, locate, timestamp: this.now(), technician: args.technician, newId: this.newId });
    await this.repo.applyChanges(changes);
    return { done: true, warnings, message: `Logger ${number} opgehaald (positie ${logger!.positionCode}). Staat weer op vrij.` };
  }
}
