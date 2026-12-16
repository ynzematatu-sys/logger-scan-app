import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { getTechnician, scanService, statusSource } from '../../services';
import { findPosition, normalizeLoggerNumber, type ScanWarning } from '../../domain/scanning';
import type { LoggerStatus } from '../../domain/types';
import { useMappingData } from './MappingOverview';
import { Card, Flash, Header, LoggerInput, StatusBadge, Warnings } from '../components/common';

type Step =
  | { kind: 'logger' }
  | { kind: 'position'; logger: string; status: LoggerStatus; warnings: ScanWarning[] }
  | { kind: 'confirm'; logger: string; status: LoggerStatus; position: string; warnings: ScanWarning[] };

export function HangScreen() {
  const { id = '' } = useParams();
  const { mapping, summary, title } = useMappingData(id);
  const [step, setStep] = useState<Step>({ kind: 'logger' });
  const [error, setError] = useState<ScanWarning[]>([]);
  const [flash, setFlash] = useState<string>();
  const [posInput, setPosInput] = useState('');
  const technician = getTechnician() || 'onbekend';

  if (!mapping || !summary) return <Header title="Ophangen" back={`/mapping/${id}`} />;

  async function onLogger(raw: string) {
    setFlash(undefined); setError([]);
    const logger = normalizeLoggerNumber(raw);
    const status = (await statusSource.getStatuses([logger]))[logger];
    const warnings = await scanService.checkLogger(logger, id, status);
    if (warnings.some((w) => w.blocking)) { setError(warnings); return; }
    setPosInput('');
    setStep({ kind: 'position', logger, status, warnings });
  }

  async function onPosition(code: string) {
    if (step.kind !== 'position') return;
    const pos = findPosition(mapping!, code);
    if (!pos) { setError([{ code: 'onbekende-positie', message: `Positie "${code}" bestaat niet in deze mapping.`, blocking: true }]); return; }
    setError([]);
    await submit(step.logger, step.status, pos.code, false);
  }

  async function submit(logger: string, status: LoggerStatus, position: string, confirmed: boolean) {
    const r = await scanService.hang({ loggerNumber: logger, mappingId: id, positionCode: position, technician, status, confirmed });
    if (r.done) { setFlash(r.message); setStep({ kind: 'logger' }); return; }
    if (r.needsConfirmation) { setStep({ kind: 'confirm', logger, status, position, warnings: r.warnings }); return; }
    setError(r.warnings.filter((w) => w.blocking));
    if (r.warnings.some((w) => w.code === 'al-op-deze-positie')) setStep({ kind: 'logger' });
  }

  return (
    <>
      <Header title={`Ophangen · ${title}`} back={`/mapping/${id}`} />
      <main>
        <div className="progress"><div style={{ width: `${(summary.filled / Math.max(1, summary.total)) * 100}%` }} /></div>
        <p className="muted small">{summary.filled} van {summary.total} posities gevuld · monteur: {technician}</p>
        <Flash message={flash} />
        <Warnings warnings={error} />

        {step.kind === 'logger' && (
          <Card>
            <h3>1. Scan of typ de logger</h3>
            <LoggerInput onSubmit={onLogger} />
            <p className="muted small">QR-scannen met de camera volgt in stap 2.</p>
          </Card>
        )}

        {step.kind === 'position' && (
          <Card>
            <div className="logger-head">
              <span>Logger <b>{step.logger}</b></span> <StatusBadge status={step.status} />
            </div>
            <Warnings warnings={step.warnings} />
            <h3>2. Welke positie?</h3>
            <form className="inline-form" onSubmit={(e) => { e.preventDefault(); if (posInput.trim()) onPosition(posInput); }}>
              <label><span>Positienummer</span>
                <input autoFocus value={posInput} onChange={(e) => setPosInput(e.target.value)} inputMode="numeric" placeholder="bijv. 7 of P07" />
              </label>
              <button className="btn primary" type="submit">OK</button>
            </form>
            <p className="muted small">Of tik een positie aan (grijs = bezet):</p>
            <div className="pos-grid">
              {summary.rows.map((r) => (
                <button key={r.position.code} className={`pos ${r.logger ? 'pos-filled' : ''}`} onClick={() => onPosition(r.position.code)}
                  title={r.logger ? `bezet door ${r.logger.number}` : 'vrij'}>
                  {r.position.code}<small>{r.position.height}</small>
                </button>
              ))}
            </div>
            <button className="btn link" onClick={() => setStep({ kind: 'logger' })}>Annuleren</button>
          </Card>
        )}

        {step.kind === 'confirm' && (
          <Card className="confirm">
            <h3>Let op</h3>
            <p>Logger <b>{step.logger}</b> → positie <b>{step.position}</b></p>
            <Warnings warnings={step.warnings} />
            <div className="actions">
              <button className="btn warn big" onClick={() => submit(step.logger, step.status, step.position, true)}>Toch ophangen</button>
              <button className="btn big" onClick={() => setStep({ kind: 'logger' })}>Annuleren</button>
            </div>
          </Card>
        )}
      </main>
    </>
  );
}
