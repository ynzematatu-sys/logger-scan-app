import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { getTechnician, scanService } from '../../services';
import { normalizeLoggerNumber, type ScanWarning } from '../../domain/scanning';
import { useMappingData } from './MappingOverview';
import { Card, Flash, Header, LoggerInput, Warnings } from '../components/common';

export function PickupScreen() {
  const { id = '' } = useParams();
  const { mapping, hung, title } = useMappingData(id);
  const [flash, setFlash] = useState<string>();
  const [warnings, setWarnings] = useState<ScanWarning[]>([]);
  const [pending, setPending] = useState<string>();
  const technician = getTechnician() || 'onbekend';

  if (!mapping) return <Header title="Ophalen" back={`/mapping/${id}`} />;

  async function pickup(raw: string, confirmed = false) {
    setFlash(undefined);
    const loggerNumber = normalizeLoggerNumber(raw);
    const r = await scanService.pickup({ loggerNumber, mappingId: id, technician, confirmed });
    setWarnings(r.warnings);
    if (r.done) { setFlash(r.message); setWarnings([]); setPending(undefined); }
    else setPending(r.needsConfirmation ? loggerNumber : undefined);
  }

  const outstanding = [...hung].sort((a, b) => (a.positionCode ?? '').localeCompare(b.positionCode ?? '', 'nl', { numeric: true }));
  return (
    <>
      <Header title={`Ophalen · ${title}`} back={`/mapping/${id}`} />
      <main>
        <Flash message={flash} />
        <Card>
          <h3>Scan of typ elke logger die je ophaalt</h3>
          <LoggerInput onSubmit={(v) => pickup(v)} disabled={!!pending} continuous
            feedback={flash ? { text: flash, ok: true } : warnings[0] ? { text: warnings[0].message, ok: false } : undefined} />
          <Warnings warnings={warnings} />
          {pending && (
            <div className="actions">
              <button className="btn warn" onClick={() => pickup(pending, true)}>Toch ophalen</button>
              <button className="btn" onClick={() => { setPending(undefined); setWarnings([]); }}>Annuleren</button>
            </div>
          )}
        </Card>
        <Card>
          <h3>Nog niet opgehaald ({outstanding.length})</h3>
          {outstanding.length === 0 ? <p>✅ Alle loggers van deze mapping zijn opgehaald.</p> : (
            <table className="table">
              <thead><tr><th>Positie</th><th>Logger</th></tr></thead>
              <tbody>{outstanding.map((l) => <tr key={l.number}><td>{l.positionCode}</td><td>{l.number}</td></tr>)}</tbody>
            </table>
          )}
        </Card>
      </main>
    </>
  );
}
