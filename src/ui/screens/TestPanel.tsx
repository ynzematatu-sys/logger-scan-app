import { useEffect, useState } from 'react';
import { repo, statusSource, syncService, syncTarget } from '../../services';
import { resetToSeed, FIRST_LOGGER, LAST_LOGGER } from '../../data/seed';
import { DEFAULT_OFFLINE } from '../../status/mockStatusSource';
import { normalizeLoggerNumber } from '../../domain/scanning';
import { formatDateTime, useRepo, useSyncState } from '../hooks';
import { Link } from 'react-router-dom';
import { Card, Header, LoggerInput } from '../components/common';

export function TestPanel() {
  const [offline, setOffline] = useState(statusSource.offlineList());
  const [msg, setMsg] = useState<string>();
  useEffect(() => statusSource.subscribe(() => setOffline(statusSource.offlineList())), []);
  const unsynced = useRepo(() => repo.getUnsyncedEvents(), []) ?? [];
  const sync = useSyncState();
  const [reachable, setReachable] = useState(syncTarget.reachable);
  const [received, setReceived] = useState(syncTarget.receivedCount());
  useEffect(() => setReceived(syncTarget.receivedCount()), [sync]);

  const toggle = (raw: string) => {
    const n = normalizeLoggerNumber(raw);
    const nowOnline = !statusSource.isOnline(n);
    statusSource.setOnline(n, nowOnline);
    setMsg(`Logger ${n} staat nu ${nowOnline ? 'online' : 'offline'}.`);
  };
  const randomOffline = () => {
    const list: string[] = [];
    for (let n = FIRST_LOGGER; n <= LAST_LOGGER; n++) if (Math.random() < 0.05) list.push(String(n));
    statusSource.setAll(list);
    setMsg(`${list.length} willekeurige loggers op offline gezet.`);
  };

  return (
    <>
      <Header title="Testpaneel" back="/" />
      <main>
        <Card className="card-test">
          <h3>Nep-databron: online / offline</h3>
          <p className="muted small">Hier speel je na of een logger data stuurt. Later komt hier een echte bron (bijv. Sense Anywhere) voor in de plaats.</p>
          <LoggerInput label="Logger omzetten (online ⇄ offline)" onSubmit={toggle} camera={false} />
          {msg && <p>{msg}</p>}
          <div className="actions">
            <button className="btn" onClick={() => { statusSource.setAll([]); setMsg('Alle loggers online.'); }}>Alles online</button>
            <button className="btn" onClick={() => { statusSource.setAll(DEFAULT_OFFLINE); setMsg('Standaardset offline teruggezet.'); }}>Standaard</button>
            <button className="btn" onClick={randomOffline}>~5% willekeurig offline</button>
          </div>
          <p><b>Nu offline ({offline.length}):</b></p>
          <div className="chips">
            {offline.map((n) => <button key={n} className="chip" onClick={() => toggle(n)} title="Tik om online te zetten">{n} ✕</button>)}
            {!offline.length && <span className="muted">geen</span>}
          </div>
        </Card>
        <Card className="card-test">
          <h3>Offline en synchronisatie</h3>
          <p className="muted small">Scans worden altijd eerst op het toestel opgeslagen en daarna naar de server gestuurd.
            In deze test is dat een <b>nep-server</b>: er gaat niets naar een echt systeem.</p>
          <table className="table">
            <tbody>
              <tr><td>Verbinding (toestel)</td><td>{sync.online ? 'online' : <b className="warn-text">offline</b>}</td></tr>
              <tr><td>Scans in wachtrij</td><td><b>{unsynced.length}</b>{sync.syncing ? ' (bezig…)' : ''}</td></tr>
              <tr><td>Laatst verstuurd</td><td>{formatDateTime(sync.lastSyncAt) || '–'}</td></tr>
              {sync.lastError && <tr><td>Laatste fout</td><td className="warn-text">{sync.lastError}</td></tr>}
              <tr><td>Ontvangen door nep-server</td><td>{received}</td></tr>
            </tbody>
          </table>
          <label className="check"><input type="checkbox" checked={reachable}
            onChange={(e) => { syncTarget.reachable = e.target.checked; setReachable(e.target.checked); if (e.target.checked) syncService.syncNow(); }} />
            Nep-server bereikbaar</label>
          <button className="btn" onClick={() => syncService.syncNow()}>Nu synchroniseren</button>
          <p className="muted small">Echt offline testen: zet de telefoon in vliegtuigmodus (de app moet één keer online geopend zijn).
            Loggerstatus wordt dan "onbekend", scans gaan in de wachtrij en worden verstuurd zodra er weer verbinding is.</p>
        </Card>
        <Card className="card-test">
          <h3>Test-QR-codes</h3>
          <p className="muted small">Een vel QR-codes voor de nep-loggers, om het scannen met de camera te testen.</p>
          <Link className="btn" to="/test/qr">QR-codes tonen / afdrukken</Link>
        </Card>
        <Card className="card-test">
          <h3>Testdata</h3>
          <button className="btn warn" onClick={async () => {
            if (!confirm('Alle gegevens in deze browser wissen en de voorbeelddata terugzetten?')) return;
            await resetToSeed(repo); statusSource.setAll(DEFAULT_OFFLINE); syncTarget.reset(); setMsg('Testdata teruggezet.');
          }}>Testdata resetten</button>
        </Card>
      </main>
    </>
  );
}
