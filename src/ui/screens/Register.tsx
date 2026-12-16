import { useMemo, useState } from 'react';
import { repo } from '../../services';
import { loggersToCsv, scanEventsToCsv } from '../../domain/csv';
import { makeLocate } from '../../services/scanService';
import { formatDateTime, useCatalog, useRepo, useStatuses } from '../hooks';
import { Card, Header, StatusBadge } from '../components/common';
import { downloadText, today } from '../download';

type Tab = 'loggers' | 'scans';

export function Register() {
  const [tab, setTab] = useState<Tab>('loggers');
  const [filter, setFilter] = useState<'alle' | 'vrij' | 'opgehangen'>('alle');
  const [q, setQ] = useState('');
  const cat = useCatalog();
  const loggers = useRepo(() => repo.getLoggers(), []) ?? [];
  const events = useRepo(async () => (await repo.getScanEvents()).sort((a, b) => b.timestamp.localeCompare(a.timestamp)), []) ?? [];
  const locate = useMemo(() => cat && makeLocate(cat), [cat]);

  const shown = loggers.filter((l) => (filter === 'alle' || l.status === filter) && l.number.includes(q.trim()));
  const statuses = useStatuses(shown.slice(0, 200).map((l) => l.number));
  const shownEvents = events.filter((e) => !q.trim() || e.loggerNumber.includes(q.trim()));
  const hungCount = loggers.filter((l) => l.status === 'opgehangen').length;

  const exportLoggers = () => locate && downloadText(`loggerregister-${today()}.csv`, loggersToCsv(loggers, (l) => {
    const loc = locate(l.mappingId!, l.positionCode!);
    return { klant: loc.customerName, hal: loc.hallName, mapping: loc.mappingLabel, hoogte: loc.height };
  }));
  const exportScans = () => downloadText(`scanlog-${today()}.csv`, scanEventsToCsv(events));

  return (
    <>
      <Header title="Loggerregister" back="/" />
      <main>
        <div className="stats">
          <div><b>{loggers.length}</b><small>loggers</small></div>
          <div><b>{loggers.length - hungCount}</b><small>vrij</small></div>
          <div><b>{hungCount}</b><small>opgehangen</small></div>
        </div>
        <div className="actions">
          <button className="btn" onClick={exportLoggers}>⬇︎ CSV register</button>
          <button className="btn" onClick={exportScans}>⬇︎ CSV scanlog</button>
        </div>
        <div className="tabs">
          <button className={tab === 'loggers' ? 'active' : ''} onClick={() => setTab('loggers')}>Loggers</button>
          <button className={tab === 'scans' ? 'active' : ''} onClick={() => setTab('scans')}>Scanlog ({events.length})</button>
        </div>
        <div className="filters">
          <input placeholder="Zoek loggernummer" value={q} onChange={(e) => setQ(e.target.value)} inputMode="numeric" />
          {tab === 'loggers' && (
            <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
              <option value="alle">Alle</option><option value="vrij">Vrij</option><option value="opgehangen">Opgehangen</option>
            </select>
          )}
        </div>
        <Card>
          {tab === 'loggers' ? (
            <table className="table">
              <thead><tr><th>Logger</th><th>Status</th><th>Waar</th><th>Data</th></tr></thead>
              <tbody>
                {shown.slice(0, 200).map((l) => {
                  const loc = l.status === 'opgehangen' && locate ? locate(l.mappingId!, l.positionCode!) : undefined;
                  return (
                    <tr key={l.number}>
                      <td>{l.number}</td>
                      <td>{l.status}</td>
                      <td className="small">{loc ? `${loc.customerName} · ${loc.hallName} · ${loc.mappingLabel} · ${loc.positionCode} (${loc.height})` : ''}</td>
                      <td><StatusBadge status={statuses[l.number]} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="table">
              <thead><tr><th>Tijd</th><th>Type</th><th>Logger</th><th>Waar</th><th>Monteur</th></tr></thead>
              <tbody>
                {shownEvents.slice(0, 300).map((e) => (
                  <tr key={e.id}>
                    <td className="small">{formatDateTime(e.timestamp)}</td>
                    <td>{e.type}</td>
                    <td>{e.loggerNumber}</td>
                    <td className="small">{e.customerName} · {e.hallName} · {e.mappingLabel} · {e.positionCode} ({e.height}){e.note ? <em> – {e.note}</em> : null}</td>
                    <td className="small">{e.technician}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {tab === 'loggers' && shown.length > 200 && <p className="muted small">Eerste 200 van {shown.length} getoond; zoek op nummer voor de rest. De CSV bevat alles.</p>}
        </Card>
      </main>
    </>
  );
}
