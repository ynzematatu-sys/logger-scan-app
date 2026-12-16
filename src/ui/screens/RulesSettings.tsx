import { useState } from 'react';
import { DEFAULT_POSITION_RULES, loadPositionRules, resetPositionRules, savePositionRules, type PositionRules } from '../../config/positionRules';
import { HEIGHTS, type FixedPointKind, type Height } from '../../domain/types';
import { Card, Header } from '../components/common';

function HeightPicker({ value, onChange }: { value: Height[]; onChange: (v: Height[]) => void }) {
  return (
    <div className="row wrap">
      {HEIGHTS.map((h) => (
        <button key={h} type="button" className={`chip-btn ${value.includes(h) ? 'on' : ''}`}
          onClick={() => onChange(value.includes(h) ? value.filter((x) => x !== h) : HEIGHTS.filter((x) => x === h || value.includes(x)))}>{h}</button>
      ))}
    </div>
  );
}

export function RulesSettings() {
  const [r, setR] = useState<PositionRules>(loadPositionRules());
  const [msg, setMsg] = useState<string>();
  const set = <K extends keyof PositionRules>(k: K, v: PositionRules[K]) => { const n = { ...r, [k]: v }; setR(n); savePositionRules(n); setMsg('Opgeslagen (in deze browser).'); };
  const num = (k: 'gridSpacingM' | 'wallMarginM' | 'rackPointSpacingM' | 'minDistanceM', label: string) => (
    <label className="field"><span>{label} <em className="muted">(standaard {DEFAULT_POSITION_RULES[k]})</em></span>
      <input type="number" step={0.5} min={0} value={r[k]} onChange={(e) => set(k, Math.max(0, Number(e.target.value)))} /></label>
  );
  return (
    <>
      <Header title="Positieregels" back="/" />
      <main>
        <div className="banner banner-todo">
          ⚠️ Voorlopige waarden (placeholders). Deze regels zijn nog niet vastgesteld door consultancy en zijn géén normwaarden.
        </div>
        <p className="muted small">Wijzigingen gelden voor nieuwe voorstellen ("Posities voorstellen" in de hal-editor). Bestaande posities en mappingen veranderen niet.
          De standaardwaarden staan in <code>src/config/positionRules.ts</code>.</p>
        <Card>
          <h3>Stellingen</h3>
          {num('rackPointSpacingM', 'Max. afstand tussen meetpunten langs een stelling (m)')}
          <span className="small muted">Hoogtes per meetpunt</span>
          <HeightPicker value={r.rackHeights} onChange={(v) => set('rackHeights', v)} />
        </Card>
        <Card>
          <h3>Open vloer (raster)</h3>
          <label className="check"><input type="checkbox" checked={r.useFloorGrid} onChange={(e) => set('useFloorGrid', e.target.checked)} /> Raster op de open vloer gebruiken</label>
          {num('gridSpacingM', 'Max. rasterafstand (m)')}
          {num('wallMarginM', 'Afstand tot buitenmuur (m)')}
          {num('minDistanceM', 'Minimale afstand tot andere punten (m)')}
          <span className="small muted">Hoogtes per rasterpunt</span>
          <HeightPicker value={r.floorGridHeights} onChange={(v) => set('floorGridHeights', v)} />
        </Card>
        <Card>
          <h3>Extra vaste punten</h3>
          {(Object.keys(r.fixedPointHeights) as FixedPointKind[]).map((k) => (
            <div key={k} className="rule-row"><b>{k}</b>
              <HeightPicker value={r.fixedPointHeights[k]} onChange={(v) => set('fixedPointHeights', { ...r.fixedPointHeights, [k]: v })} /></div>
          ))}
          <p className="muted small">Geen hoogte gekozen = dit soort punt levert geen positie op.</p>
        </Card>
        {msg && <p className="muted small">{msg}</p>}
        <button className="btn" onClick={() => { resetPositionRules(); setR(loadPositionRules()); setMsg('Standaardwaarden teruggezet.'); }}>Standaardwaarden terugzetten</button>
      </main>
    </>
  );
}
