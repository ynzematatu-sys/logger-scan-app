// Core domain types. Kept free of React and storage details so the logic
// can be tested and later moved to a server or into Ambient.

export type Height = 'laag' | 'midden' | 'hoog';
export const HEIGHTS: Height[] = ['laag', 'midden', 'hoog'];

export type Season = 'zomer' | 'winter';

export interface Customer {
  id: string;
  name: string;
}

/** A rack drawn as a rectangle on the hall floor plan (metres, origin top-left). */
export interface Rack {
  id: string;
  label: string;
  x: number;
  y: number;
  widthM: number;
  depthM: number;
}

export type FixedPointKind = 'deur' | 'koelunit' | 'dak' | 'overig';

export interface FixedPoint {
  id: string;
  kind: FixedPointKind;
  x: number;
  y: number;
  label?: string;
}

/** One position = one logger. A rack point with three heights gives three positions. */
export interface Position {
  code: string; // P01, P02 ...
  x: number; // metres
  y: number; // metres
  height: Height;
  source: 'auto' | 'handmatig';
}

export interface Hall {
  id: string;
  customerId: string;
  name: string;
  widthM: number;
  lengthM: number;
  racks: Rack[];
  fixedPoints: FixedPoint[];
  /** The hall's current position set. Mappings take a copy (snapshot). */
  positions: Position[];
  /** Background image (PDFs are converted to an image when uploaded). */
  background?: { dataUrl: string; fileName: string };
  backgroundOpacity?: number;
}

export interface Mapping {
  id: string;
  customerId: string;
  hallId: string;
  season: Season;
  year: number;
  /** Snapshot of the hall's positions at the time the mapping was created. */
  positions: Position[];
  createdAt: string;
}

export type LoggerState = 'vrij' | 'opgehangen';

export interface Logger {
  number: string;
  status: LoggerState;
  mappingId?: string;
  positionCode?: string;
  since?: string;
}

export type ScanType = 'ophangen' | 'ophalen';

/** One line in the scan log. Names are copied in so the CSV stays readable later. */
export interface ScanEvent {
  id: string;
  type: ScanType;
  loggerNumber: string;
  mappingId: string;
  customerId: string;
  customerName: string;
  hallId: string;
  hallName: string;
  mappingLabel: string;
  positionCode: string;
  height: Height | '';
  timestamp: string; // ISO
  technician: string;
  note?: string;
  /** Set once the event has been sent to a server (not used yet in the test). */
  syncedAt?: string;
}

export type OnlineState = 'online' | 'offline' | 'onbekend';

export interface LoggerStatus {
  state: OnlineState;
  lastSeen?: string;
}

/** Where a logger hangs, with names resolved (used for events and messages). */
export interface Location {
  mappingId: string;
  mappingLabel: string;
  customerId: string;
  customerName: string;
  hallId: string;
  hallName: string;
  positionCode: string;
  height: Height | '';
}

export function mappingLabel(m: Pick<Mapping, 'season' | 'year'>): string {
  return `${m.season} ${m.year}`;
}
