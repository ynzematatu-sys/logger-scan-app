import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { repo } from '../../services';
import { newId } from '../../domain/ids';
import { HEIGHTS, type FixedPointKind, type Hall, type Height, type Position } from '../../domain/types';
import { groupByPoint, nextCode, proposePositions, renumber } from '../../domain/positions';
import { loadPositionRules } from '../../config/positionRules';
import { FloorPlan, pointKey, type Target } from '../components/FloorPlan';
import { Card, Header } from '../components/common';
import { fileToBackground } from '../fileToBackground';

type Tool = 'selecteren' | 'stelling' | 'vast' | 'positie';
const KINDS: FixedPointKind[] = ['deur', 'koelunit', 'dak', 'overig'];
const r1 = (v: number) => Math.round(v * 10) / 10;

function NumField({ label, value, onChange, step = 0.1 }: { label: string; value: number; onChange: (v: number) => void; step?: number }) {
  return (
    <label className="field small-field"><span>{label}</span>
      <input type="number" step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} inputMode="decimal" />
    </label>
  );
}

export function HallEditor() {
  const { id = '' } = useParams();
  const [hall, setHall] = useState<Hall>();
  const [customerName, setCustomerName] = useState('');
  const [mappingCount, setMappingCount] = useState(0);
  const [tool, setTool] = useState<Tool>('selecteren');
  const [kind, setKind] = useState<FixedPointKind>('deur');
  const [newHeights, setNewHeights] = useState<Height[]>(['midden']);
  const [sel, setSel] = useState<Target>();
  const [msg, setMsg] = useState<string>();
  const [busy, setBusy] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    (async () => {
      const h = await repo.getHall(id);
      setHall(h);
      if (h) {
        setCustomerName((await repo.getCustomers()).find((c) => c.id === h.customerId)?.name ?? '');
        setMappingCount((await repo.getMappings()).filter((m) => m.hallId === h.id).length);
      }
    })();
  }, [id]);
  useEffect(() => () => clearTimeout(saveTimer.current), []);

  if (!hall) return <Header title="Hal" back="/klanten" />;

  /** Change the hall and save (debounced). */
  const update = (fn: (h: Hall) => Hall) => {
    setHall((prev) => {
      const next = fn(structuredClone(prev!));
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => repo.saveHall(next), 300);
      return next;
    });
  };

  const groups = groupByPoint(hall.positions);
  const selRack = sel?.kind === 'rack' ? hall.racks.find((r) => r.id === sel.id) : undefined;
  const selFixed = sel?.kind === 'fixed' ? hall.fixedPoints.find((f) => f.id === sel.id) : undefined;
  const selPoint = sel?.kind === 'point' ? groups.find((g) => pointKey(g) === sel.key) : undefined;

  const onBackgroundTap = (x: number, y: number) => {
    if (tool === 'selecteren') { setSel(undefined); return; }
    if (tool === 'stelling') {
      const rid = newId();
      update((h) => ({ ...h, racks: [...h.racks, { id: rid, label: String.fromCharCode(65 + (h.racks.length % 26)), x: r1(Math.max(0, x - 5)), y: r1(y), widthM: 10, depthM: 1.2 }] }));
      setSel({ kind: 'rack', id: rid });
    } else if (tool === 'vast') {
      const fid = newId();
      update((h) => ({ ...h, fixedPoints: [...h.fixedPoints, { id: fid, kind, x, y }] }));
      setSel({ kind: 'fixed', id: fid });
    } else if (tool === 'positie') {
      if (!newHeights.length) { setMsg('Kies minstens één hoogte.'); return; }
      update((h) => {
        const added: Position[] = [];
        for (const height of HEIGHTS.filter((v) => newHeights.includes(v))) {
          added.push({ code: nextCode([...h.positions, ...added]), x, y, height, source: 'handmatig' });
        }
        return { ...h, positions: [...h.positions, ...added] };
      });
      setSel({ kind: 'point', key: pointKey({ x, y }) });
    }
    setTool('selecteren');
  };

  const onDragEnd = (t: Target, dx: number, dy: number) => {
    const clampX = (v: number) => r1(Math.min(hall.widthM, Math.max(0, v)));
    const clampY = (v: number) => r1(Math.min(hall.lengthM, Math.max(0, v)));
    if (t.kind === 'rack') update((h) => ({ ...h, racks: h.racks.map((r) => r.id === t.id ? { ...r, x: clampX(r.x + dx), y: clampY(r.y + dy) } : r) }));
    if (t.kind === 'fixed') update((h) => ({ ...h, fixedPoints: h.fixedPoints.map((f) => f.id === t.id ? { ...f, x: clampX(f.x + dx), y: clampY(f.y + dy) } : f) }));
    if (t.kind === 'point') {
      const g = groups.find((x) => pointKey(x) === t.key);
      if (!g) return;
      const nx = clampX(g.x + dx), ny = clampY(g.y + dy);
      update((h) => ({ ...h, positions: h.positions.map((p) => pointKey(p) === t.key ? { ...p, x: nx, y: ny } : p) }));
      setSel({ kind: 'point', key: pointKey({ x: nx, y: ny }) });
      return;
    }
    setSel(t);
  };

  const propose = () => {
    if (hall.positions.length && !confirm(`De huidige ${hall.positions.length} posities vervangen door een nieuw voorstel volgens de regels?`)) return;
    update((h) => ({ ...h, positions: proposePositions(h, loadPositionRules()) }));
    setSel(undefined);
    setMsg('Posities voorgesteld volgens de (voorlopige) regels.');
  };

  const onFile = async (file?: File) => {
    if (!file) return;
    setBusy(true); setMsg(undefined);
    try {
      const bg = await fileToBackground(file);
      update((h) => ({ ...h, background: bg, backgroundOpacity: h.backgroundOpacity ?? 0.5 }));
      setMsg(`Achtergrond geladen: ${bg.fileName}. Zorg dat de buitenmaten van de hal kloppen: de afbeelding wordt daarop uitgerekt.`);
    } catch (e) {
      setMsg(`Kon het bestand niet laden: ${(e as Error).message}`);
    } finally { setBusy(false); }
  };

  return (
    <>
      <Header title={`Hal: ${hall.name}`} back="/klanten" />
      <main className="wide">
        <p className="muted">{customerName}{mappingCount ? ` · ${mappingCount} mapping(en) – die houden hun eigen kopie van de posities` : ''}</p>

        <Card>
          <div className="row wrap">
            <label className="field"><span>Naam hal</span>
              <input value={hall.name} onChange={(e) => update((h) => ({ ...h, name: e.target.value }))} /></label>
            <NumField label="Breedte (m)" value={hall.widthM} onChange={(v) => update((h) => ({ ...h, widthM: Math.max(1, v) }))} />
            <NumField label="Lengte (m)" value={hall.lengthM} onChange={(v) => update((h) => ({ ...h, lengthM: Math.max(1, v) }))} />
          </div>
          <div className="row wrap align-end">
            <label className="btn file-btn">{busy ? 'Bezig…' : hall.background ? 'Andere plattegrond' : '📄 Plattegrond (afbeelding of pdf)'}
              <input type="file" accept="image/*,application/pdf,.pdf" hidden disabled={busy} onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
            {hall.background && (
              <>
                <label className="field small-field"><span>Doorzichtigheid</span>
                  <input type="range" min={0.1} max={1} step={0.05} value={hall.backgroundOpacity ?? 0.5}
                    onChange={(e) => update((h) => ({ ...h, backgroundOpacity: Number(e.target.value) }))} /></label>
                <button className="btn" onClick={() => update((h) => { delete h.background; return h; })}>Achtergrond weg</button>
              </>
            )}
          </div>
        </Card>

        <div className="toolbar">
          {(['selecteren', 'stelling', 'vast', 'positie'] as Tool[]).map((t) => (
            <button key={t} className={`btn ${tool === t ? 'primary' : ''}`} onClick={() => setTool(t)}>
              {{ selecteren: '☝️ Selecteren', stelling: '+ Stelling', vast: '+ Vast punt', positie: '+ Positie' }[t]}
            </button>
          ))}
        </div>
        {tool === 'vast' && (
          <div className="row wrap">{KINDS.map((k) => <button key={k} className={`chip-btn ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>{k}</button>)}</div>
        )}
        {tool === 'positie' && (
          <div className="row wrap">{HEIGHTS.map((h) => (
            <button key={h} className={`chip-btn ${newHeights.includes(h) ? 'on' : ''}`}
              onClick={() => setNewHeights((v) => v.includes(h) ? v.filter((x) => x !== h) : [...v, h])}>{h}</button>
          ))}</div>
        )}
        <p className="muted small">
          {tool === 'selecteren' ? 'Tik op een stelling, vast punt of positie om te bewerken; sleep om te verplaatsen.' : 'Tik op de plattegrond waar je het wilt plaatsen.'}
        </p>

        <FloorPlan hall={hall} positions={hall.positions} selected={sel} editable
          tone={(items) => (items.some((p) => p.source === 'handmatig') ? 'deels' : 'normaal')}
          onTap={(t) => setSel(t)} onBackgroundTap={onBackgroundTap} onDragEnd={onDragEnd} />

        {selRack && (
          <Card>
            <h3>Stelling {selRack.label}</h3>
            <div className="row wrap">
              <label className="field small-field"><span>Naam</span>
                <input value={selRack.label} onChange={(e) => update((h) => ({ ...h, racks: h.racks.map((r) => r.id === selRack.id ? { ...r, label: e.target.value } : r) }))} /></label>
              {(['x', 'y', 'widthM', 'depthM'] as const).map((f) => (
                <NumField key={f} label={{ x: 'x (m)', y: 'y (m)', widthM: 'Breedte (m)', depthM: 'Diepte (m)' }[f]} value={selRack[f]}
                  onChange={(v) => update((h) => ({ ...h, racks: h.racks.map((r) => r.id === selRack.id ? { ...r, [f]: Math.max(f.endsWith('M') ? 0.1 : 0, v) } : r) }))} />
              ))}
            </div>
            <div className="actions">
              <button className="btn" onClick={() => update((h) => ({ ...h, racks: h.racks.map((r) => r.id === selRack.id ? { ...r, widthM: r.depthM, depthM: r.widthM } : r) }))}>↻ Draaien</button>
              <button className="btn" onClick={() => { update((h) => ({ ...h, racks: h.racks.filter((r) => r.id !== selRack.id) })); setSel(undefined); }}>🗑 Verwijderen</button>
            </div>
          </Card>
        )}
        {selFixed && (
          <Card>
            <h3>Vast punt</h3>
            <div className="row wrap">
              <label className="field small-field"><span>Soort</span>
                <select value={selFixed.kind} onChange={(e) => update((h) => ({ ...h, fixedPoints: h.fixedPoints.map((f) => f.id === selFixed.id ? { ...f, kind: e.target.value as FixedPointKind } : f) }))}>
                  {KINDS.map((k) => <option key={k}>{k}</option>)}
                </select></label>
              {(['x', 'y'] as const).map((f) => (
                <NumField key={f} label={`${f} (m)`} value={selFixed[f]} onChange={(v) => update((h) => ({ ...h, fixedPoints: h.fixedPoints.map((p) => p.id === selFixed.id ? { ...p, [f]: v } : p) }))} />
              ))}
            </div>
            <button className="btn" onClick={() => { update((h) => ({ ...h, fixedPoints: h.fixedPoints.filter((f) => f.id !== selFixed.id) })); setSel(undefined); }}>🗑 Verwijderen</button>
            <p className="muted small">Een vast punt levert pas posities op na "Posities voorstellen" (of voeg zelf een positie toe).</p>
          </Card>
        )}
        {selPoint && (
          <Card>
            <h3>Meetpunt ({selPoint.x}, {selPoint.y}) m</h3>
            <table className="table">
              <tbody>
                {selPoint.items.map((p) => (
                  <tr key={p.code}>
                    <td><b>{p.code}</b></td>
                    <td>
                      <select value={p.height} onChange={(e) => update((h) => ({ ...h, positions: h.positions.map((q) => q.code === p.code ? { ...q, height: e.target.value as Height, source: 'handmatig' } : q) }))}>
                        {HEIGHTS.map((x) => <option key={x}>{x}</option>)}
                      </select>
                    </td>
                    <td className="small muted">{p.source}</td>
                    <td><button className="btn" onClick={() => update((h) => ({ ...h, positions: h.positions.filter((q) => q.code !== p.code) }))}>🗑</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="actions">
              <button className="btn" onClick={() => update((h) => ({ ...h, positions: [...h.positions, { code: nextCode(h.positions), x: selPoint.x, y: selPoint.y, height: 'midden', source: 'handmatig' }] }))}>+ Hoogte</button>
              <button className="btn" onClick={() => { update((h) => ({ ...h, positions: h.positions.filter((q) => pointKey(q) !== pointKey(selPoint)) })); setSel(undefined); }}>🗑 Hele punt</button>
            </div>
          </Card>
        )}

        <Card>
          <h3>Posities: {hall.positions.length} = {hall.positions.length} loggers nodig</h3>
          {msg && <p>{msg}</p>}
          <div className="actions">
            <button className="btn primary" onClick={propose}>✨ Posities voorstellen</button>
            <button className="btn" onClick={() => { update((h) => ({ ...h, positions: renumber(h.positions) })); setSel(undefined); setMsg('Opnieuw genummerd (voor naar achter, links naar rechts).'); }}>Hernummeren</button>
          </div>
          <p className="muted small">
            Het voorstel gebruikt de <Link to="/instellingen">positieregels</Link>. Die waarden zijn <b>voorlopig (placeholders)</b> en
            moeten nog door consultancy worden vastgesteld. Nieuwe mappingen nemen een kopie van deze posities; bestaande mappingen veranderen niet.
          </p>
        </Card>
      </main>
    </>
  );
}
