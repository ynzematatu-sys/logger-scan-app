import { useEffect, useState } from 'react';
import { repo, statusSource } from '../../services';
import { resetToSeed, FIRST_LOGGER, LAST_LOGGER } from '../../data/seed';
import { DEFAULT_OFFLINE } from '../../status/mockStatusSource';
import { normalizeLoggerNumber } from '../../domain/scanning';
import { useRepo } from '../hooks';
import { Link } from 'react-router-dom';
import { Card, Header, LoggerInput } from '../components/common';

export function TestPanel() {
  const [offline, setOffline] = useState(statusSource.offlineList());
  const [msg, setMsg] = useState<string>();
  useEffect(() => statusSource.subscribe(() => setOffline(statusSource.offlineList())), []);
  const unsynced = useRepo(() => repo.getUnsyncedEvents(), []) ?? [];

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
          <h3>Test-QR-codes</h3>
          <p className="muted small">Een vel QR-codes voor de nep-loggers, om het scannen met de camera te testen.</p>
          <Link className="btn" to="/test/qr">QR-codes tonen / afdrukken</Link>
        </Card>
        <Card className="card-test">
          <h3>Testdata</h3>
          <p className="muted small">Scans nog niet gesynchroniseerd (wachtrij voor een latere server): {unsynced.length}</p>
          <button className="btn warn" onClick={async () => {
            if (!confirm('Alle gegevens in deze browser wissen en de voorbeelddata terugzetten?')) return;
            await resetToSeed(repo); statusSource.setAll(DEFAULT_OFFLINE); setMsg('Testdata teruggezet.');
          }}>Testdata resetten</button>
        </Card>
      </main>
    </>
  );
}
