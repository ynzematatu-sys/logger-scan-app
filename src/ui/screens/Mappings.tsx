import { useState } from 'react';
import { Link } from 'react-router-dom';
import { repo } from '../../services';
import { newId } from '../../domain/ids';
import { mappingLabel, type Season } from '../../domain/types';
import { useCatalog, useRepo } from '../hooks';
import { Card, Header } from '../components/common';

export function Mappings() {
  const cat = useCatalog();
  const loggers = useRepo(() => repo.getLoggers(), []) ?? [];
  const [customerId, setCustomerId] = useState('');
  const [hallId, setHallId] = useState('');
  const [season, setSeason] = useState<Season>(new Date().getMonth() >= 3 && new Date().getMonth() <= 8 ? 'zomer' : 'winter');
  const [year, setYear] = useState(new Date().getFullYear());
  const [msg, setMsg] = useState<string>();
  if (!cat) return <Header title="Mappingen" back="/" />;

  const halls = cat.halls.filter((h) => h.customerId === customerId);
  const hall = cat.halls.find((h) => h.id === hallId);
  const free = loggers.filter((l) => l.status === 'vrij').length;

  async function create() {
    if (!hall) return;
    if (cat!.mappings.some((m) => m.hallId === hall.id && m.season === season && m.year === year)) {
      setMsg(`Er bestaat al een mapping ${season} ${year} voor deze hal.`); return;
    }
    await repo.saveMapping({ id: newId(), customerId, hallId, season, year, positions: structuredClone(hall.positions), createdAt: new Date().toISOString() });
    setMsg(`Mapping aangemaakt: ${hall.name} · ${season} ${year} · ${hall.positions.length} loggers nodig.`);
  }

  return (
    <>
      <Header title="Mappingen" back="/" />
      <main>
        <Card>
          <h3>Nieuwe mapping</h3>
          <label className="field"><span>Klant</span>
            <select value={customerId} onChange={(e) => { setCustomerId(e.target.value); setHallId(''); }}>
              <option value="">– kies –</option>
              {cat.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="field"><span>Hal</span>
            <select value={hallId} onChange={(e) => setHallId(e.target.value)} disabled={!customerId}>
              <option value="">– kies –</option>
              {halls.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          </label>
          <div className="row">
            <label className="field"><span>Seizoen</span>
              <select value={season} onChange={(e) => setSeason(e.target.value as Season)}>
                <option value="zomer">zomer</option><option value="winter">winter</option>
              </select>
            </label>
            <label className="field"><span>Jaar</span>
              <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} />
            </label>
          </div>
          {hall && (
            <p className={hall.positions.length > free || !hall.positions.length ? 'warn-text' : 'muted'}>
              Benodigde loggers: <b>{hall.positions.length}</b> (posities van de hal) · nu vrij in register: {free}
            </p>
          )}
          <button className="btn primary" disabled={!hall || !hall.positions.length} onClick={create}>Mapping aanmaken</button>
          {msg && <p>{msg}</p>}
          <p className="muted small">De mapping krijgt een kopie van de huidige posities van de hal. Posities aanpassen doe je bij <Link to="/klanten">Klanten en hallen</Link>.</p>
        </Card>
        <Card>
          <h3>Bestaande mappingen</h3>
          <table className="table">
            <thead><tr><th>Klant / hal</th><th>Mapping</th><th>Opgehangen</th></tr></thead>
            <tbody>
              {cat.mappings.map((m) => {
                const n = loggers.filter((l) => l.mappingId === m.id && l.status === 'opgehangen').length;
                return (
                  <tr key={m.id}>
                    <td><Link to={`/mapping/${m.id}`}>{cat.customers.find((c) => c.id === m.customerId)?.name} · {cat.halls.find((h) => h.id === m.hallId)?.name}</Link></td>
                    <td>{mappingLabel(m)}</td>
                    <td>{n}/{m.positions.length}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      </main>
    </>
  );
}
