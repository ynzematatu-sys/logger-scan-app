import { useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import type { FixedPoint, FixedPointKind, Hall, Position, Rack } from '../../domain/types';
import { groupByPoint } from '../../domain/positions';

export type Target =
  | { kind: 'rack'; id: string }
  | { kind: 'fixed'; id: string }
  | { kind: 'point'; key: string }; // key = "x|y" of a group of positions

export type PointTone = 'normaal' | 'leeg' | 'gevuld' | 'deels' | 'offline' | 'geselecteerd';

export const pointKey = (p: { x: number; y: number }) => `${Math.round(p.x * 10) / 10}|${Math.round(p.y * 10) / 10}`;

const FIXED_ICON: Record<FixedPointKind, string> = { deur: '🚪', koelunit: '❄️', dak: '⬆️', overig: '★' };

function rangeLabel(items: Position[]): string {
  const codes = items.map((p) => p.code).sort((a, b) => a.localeCompare(b, 'nl', { numeric: true }));
  if (codes.length === 1) return codes[0];
  return `${codes[0]}–${codes[codes.length - 1].replace(/^P0*/i, '')}`;
}

/**
 * SVG floor plan in metres (origin top-left). Used read-only by the technician
 * (tap a point) and editable by the consultant (tap + drag).
 */
export function FloorPlan({
  hall, positions, tone, selected, editable = false, onTap, onBackgroundTap, onDragEnd,
}: {
  hall: Pick<Hall, 'widthM' | 'lengthM' | 'racks' | 'fixedPoints' | 'background' | 'backgroundOpacity'>;
  positions: Position[];
  tone?: (items: Position[]) => PointTone;
  selected?: Target;
  editable?: boolean;
  onTap?: (t: Target, items?: Position[]) => void;
  onBackgroundTap?: (x: number, y: number) => void;
  /** Called once when a drag ends, with the total movement in metres. */
  onDragEnd?: (t: Target, dx: number, dy: number) => void;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [zoom, setZoom] = useState(1);
  const [drag, setDrag] = useState<{ t: Target; sx: number; sy: number; dx: number; dy: number; moved: boolean }>();

  const W = hall.widthM, L = hall.lengthM;
  const u = Math.max(W, L) / 50; // base unit for sizes, scales with the hall
  const pad = u * 2;
  const groups = groupByPoint(positions);

  const toMetres = (e: { clientX: number; clientY: number }) => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const m = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: m.x, y: m.y };
  };

  const down = (t: Target, items?: Position[]) => (e: RPointerEvent) => {
    e.stopPropagation();
    if (!editable) { onTap?.(t, items); return; }
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const m = toMetres(e);
    setDrag({ t, sx: m.x, sy: m.y, dx: 0, dy: 0, moved: false });
  };
  const move = (e: RPointerEvent) => {
    if (!drag) return;
    const m = toMetres(e);
    const dx = Math.round((m.x - drag.sx) * 10) / 10, dy = Math.round((m.y - drag.sy) * 10) / 10;
    setDrag({ ...drag, dx, dy, moved: drag.moved || Math.hypot(dx, dy) > u * 0.4 });
  };
  const up = (items?: Position[]) => (e: RPointerEvent) => {
    e.stopPropagation(); // otherwise the svg's handler would end the same drag twice
    if (!drag) return;
    if (drag.moved) onDragEnd?.(drag.t, drag.dx, drag.dy); else onTap?.(drag.t, items);
    setDrag(undefined);
  };
  const offset = (t: Target) => {
    if (!drag?.moved) return { dx: 0, dy: 0 };
    const same = drag.t.kind === t.kind && (('id' in t && 'id' in drag.t && t.id === drag.t.id) || ('key' in t && 'key' in drag.t && t.key === drag.t.key));
    return same ? { dx: drag.dx, dy: drag.dy } : { dx: 0, dy: 0 };
  };
  const isSel = (t: Target) => !!selected && selected.kind === t.kind &&
    (('id' in t && 'id' in selected && t.id === selected.id) || ('key' in t && 'key' in selected && t.key === selected.key));

  return (
    <div className="plan">
      <div className="plan-zoom">
        <button type="button" className="btn" onClick={() => setZoom((z) => Math.max(1, z - 0.5))} aria-label="Uitzoomen">−</button>
        <span className="small">{Math.round(zoom * 100)}%</span>
        <button type="button" className="btn" onClick={() => setZoom((z) => Math.min(4, z + 0.5))} aria-label="Inzoomen">+</button>
        <span className="small muted">{W} × {L} m</span>
      </div>
      <div className="plan-scroll">
        <svg ref={svgRef} viewBox={`${-pad} ${-pad} ${W + 2 * pad} ${L + 2 * pad}`} style={{ width: `${zoom * 100}%` }}
          onPointerMove={move} onPointerUp={up()}
          onPointerDown={(e) => { if (onBackgroundTap) { const m = toMetres(e); if (m.x >= 0 && m.y >= 0 && m.x <= W && m.y <= L) onBackgroundTap(Math.round(m.x * 10) / 10, Math.round(m.y * 10) / 10); } }}>
          <rect x={0} y={0} width={W} height={L} className="plan-hall" strokeWidth={u * 0.15} />
          {hall.background && (
            <image href={hall.background.dataUrl} x={0} y={0} width={W} height={L} preserveAspectRatio="none"
              opacity={hall.backgroundOpacity ?? 0.5} pointerEvents="none" />
          )}
          {hall.racks.map((r: Rack) => {
            const t: Target = { kind: 'rack', id: r.id }; const o = offset(t);
            return (
              <g key={r.id} onPointerDown={down(t)} onPointerUp={up()} className={`plan-rack ${isSel(t) ? 'sel' : ''}`}>
                <rect x={r.x + o.dx} y={r.y + o.dy} width={r.widthM} height={r.depthM} strokeWidth={u * 0.12} />
                <text x={r.x + o.dx + u * 0.3} y={r.y + o.dy - u * 0.3} fontSize={u * 0.9}>{r.label}</text>
              </g>
            );
          })}
          {hall.fixedPoints.map((f: FixedPoint) => {
            const t: Target = { kind: 'fixed', id: f.id }; const o = offset(t);
            return (
              <g key={f.id} onPointerDown={down(t)} onPointerUp={up()} className={`plan-fixed ${isSel(t) ? 'sel' : ''}`}>
                <rect x={f.x + o.dx - u * 0.8} y={f.y + o.dy - u * 0.8} width={u * 1.6} height={u * 1.6} rx={u * 0.3} strokeWidth={u * 0.1} />
                <text x={f.x + o.dx} y={f.y + o.dy + u * 0.4} fontSize={u * 1.1} textAnchor="middle">{FIXED_ICON[f.kind]}</text>
              </g>
            );
          })}
          {groups.map((g) => {
            const t: Target = { kind: 'point', key: pointKey(g) }; const o = offset(t);
            const cls = isSel(t) ? 'geselecteerd' : tone?.(g.items) ?? 'normaal';
            return (
              <g key={pointKey(g)} onPointerDown={down(t, g.items)} onPointerUp={up(g.items)} className={`plan-point tone-${cls}`}>
                <circle cx={g.x + o.dx} cy={g.y + o.dy} r={u * 1.5} className="hit" />
                <circle cx={g.x + o.dx} cy={g.y + o.dy} r={u * 0.75} strokeWidth={u * 0.15} />
                {g.items.length > 1 && <text x={g.x + o.dx} y={g.y + o.dy + u * 0.3} fontSize={u * 0.8} textAnchor="middle" className="cnt">{g.items.length}</text>}
                <text x={g.x + o.dx} y={g.y + o.dy - u * 1.1} fontSize={u * 0.85} textAnchor="middle" className="lbl">{rangeLabel(g.items)}</text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
