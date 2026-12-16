// ─────────────────────────────────────────────────────────────────────────────
//  POSITIEREGELS – PLACEHOLDER-WAARDEN
//
//  ⚠️  Deze waarden zijn NIET vastgesteld en zijn GEEN normwaarden (niet uit GDP,
//      WHO, ISPE of een andere richtlijn). Ze moeten nog door consultancy worden
//      bepaald. Ze staan hier alleen zodat de app iets kan voorstellen.
//
//  De standaardwaarden staan hieronder. In de app kunnen ze tijdelijk worden
//  aangepast via "Instellingen positieregels" (opgeslagen in de browser).
// ─────────────────────────────────────────────────────────────────────────────
import type { FixedPointKind, Height } from '../domain/types';

export interface PositionRules {
  /** Maximale afstand tussen rasterpunten op de open vloer (m). */
  gridSpacingM: number;
  /** Afstand van rasterpunten tot de buitenmuur (m). */
  wallMarginM: number;
  /** Raster op de open vloer gebruiken. */
  useFloorGrid: boolean;
  /** Hoogtes per rasterpunt op de open vloer. */
  floorGridHeights: Height[];
  /** Maximale afstand tussen meetpunten langs een stelling (m). Korte stellingen krijgen 1 punt. */
  rackPointSpacingM: number;
  /** Hoogtes per meetpunt aan een stelling. */
  rackHeights: Height[];
  /** Extra vaste punten: welke hoogtes bij welk soort punt. Leeg = geen positie. */
  fixedPointHeights: Record<FixedPointKind, Height[]>;
  /** Rasterpunten dichter dan dit bij een ander punt of in een stelling vervallen (m). */
  minDistanceM: number;
}

/** PLACEHOLDER – nog vast te stellen door consultancy. */
export const DEFAULT_POSITION_RULES: PositionRules = {
  gridSpacingM: 10, // PLACEHOLDER
  wallMarginM: 1, // PLACEHOLDER
  useFloorGrid: true, // PLACEHOLDER
  floorGridHeights: ['midden'], // PLACEHOLDER
  rackPointSpacingM: 10, // PLACEHOLDER
  rackHeights: ['laag', 'midden', 'hoog'], // PLACEHOLDER
  fixedPointHeights: {
    deur: ['midden'], // PLACEHOLDER
    koelunit: ['midden'], // PLACEHOLDER
    dak: ['hoog'], // PLACEHOLDER
    overig: ['midden'], // PLACEHOLDER
  },
  minDistanceM: 3, // PLACEHOLDER
};

const KEY = 'position-rules';

export function loadPositionRules(): PositionRules {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (raw) return { ...DEFAULT_POSITION_RULES, ...(JSON.parse(raw) as Partial<PositionRules>) };
  } catch { /* ignore corrupt settings */ }
  return structuredClone(DEFAULT_POSITION_RULES);
}

export function savePositionRules(rules: PositionRules): void {
  globalThis.localStorage?.setItem(KEY, JSON.stringify(rules));
}

export function resetPositionRules(): void {
  globalThis.localStorage?.removeItem(KEY);
}
