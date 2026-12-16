import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useSyncState } from '../hooks';
import type { LoggerStatus } from '../../domain/types';
import type { ScanWarning } from '../../domain/scanning';
// Loaded on first use: keeps the QR library out of the start-up bundle.
const QrScanner = lazy(() => import('./QrScanner').then((m) => ({ default: m.QrScanner })));

export function Header({ title, back }: { title: string; back?: string }) {
  return (
    <header className="topbar">
      {back ? <Link to={back} className="back" aria-label="Terug">‹</Link> : <span className="back" />}
      <h1>{title}</h1>
      <SyncPill />
      <span className="test-badge" title="Testomgeving – nepdata">TEST</span>
    </header>
  );
}

/** Connection + sync queue status, always visible in the header. */
export function SyncPill() {
  const s = useSyncState();
  const [label, cls, tip] = !s.online
    ? [`offline${s.pending ? ` · ${s.pending}` : ''}`, 'pill-off', `Geen verbinding. ${s.pending} scan(s) wachten; ze worden verstuurd zodra er weer verbinding is.`]
    : s.syncing ? ['sync…', 'pill-busy', 'Bezig met versturen']
    : s.lastError ? [`⚠ ${s.pending}`, 'pill-err', `Versturen mislukt: ${s.lastError}. ${s.pending} scan(s) wachten.`]
    : s.pending ? [`↑ ${s.pending}`, 'pill-busy', `${s.pending} scan(s) wachten op versturen`]
    : ['✓', 'pill-ok', 'Alle scans verstuurd'];
  return <Link to="/test" className={`sync-pill ${cls}`} title={tip} aria-label={tip}>{label}</Link>;
}

export function StatusBadge({ status }: { status?: LoggerStatus }) {
  const s = status?.state ?? 'onbekend';
  return <span className={`badge badge-${s}`}>{s}</span>;
}

export function Warnings({ warnings }: { warnings: ScanWarning[] }) {
  if (!warnings.length) return null;
  return (
    <ul className="warnings">
      {warnings.map((w, i) => (
        <li key={i} className={w.blocking ? 'warn-block' : 'warn'}>
          {w.blocking ? '⛔ ' : '⚠️ '}{w.message}
        </li>
      ))}
    </ul>
  );
}

export function Flash({ message }: { message?: string }) {
  if (!message) return null;
  return <div className="flash" role="status">✅ {message}</div>;
}

/** Logger number entry: camera QR scan or typing the number by hand. */
export function LoggerInput({ onSubmit, disabled, label = 'Loggernummer', camera = true, continuous = false, feedback }: {
  onSubmit: (value: string) => void; disabled?: boolean; label?: string; camera?: boolean; continuous?: boolean;
  /** Latest result, shown inside the scanner in continuous mode. */
  feedback?: { text: string; ok: boolean };
}) {
  const [value, setValue] = useState('');
  const [scanning, setScanning] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!disabled && !scanning) ref.current?.focus({ preventScroll: true }); }, [disabled, scanning]);
  // A question for the user (e.g. "toch ophalen?") needs the screen: close the camera.
  useEffect(() => { if (disabled) setScanning(false); }, [disabled]);
  return (
    <>
      {camera && (
        <button type="button" className="btn primary big scan-btn" disabled={disabled} onClick={() => setScanning(true)}>
          📷 Scan QR-code
        </button>
      )}
      <form className="inline-form" onSubmit={(e) => { e.preventDefault(); if (value.trim()) { onSubmit(value); setValue(''); } }}>
        <label>
          <span>{camera ? `Of typ het ${label.toLowerCase()}` : label}</span>
          <input ref={ref} value={value} onChange={(e) => setValue(e.target.value)} inputMode="numeric"
            autoComplete="off" placeholder="bijv. 1023" disabled={disabled} />
        </label>
        <button type="submit" className="btn" disabled={disabled || !value.trim()}>OK</button>
      </form>
      {scanning && (
        <Suspense fallback={<div className="scanner"><p className="scanner-last">Camera starten…</p></div>}>
        <QrScanner continuous={continuous} feedback={feedback}
          hint={continuous ? 'Scan de loggers na elkaar. Tik op Sluiten als je klaar bent.' : undefined}
          onClose={() => setScanning(false)}
          onScan={(n) => { if (!continuous) setScanning(false); onSubmit(n); }} />
        </Suspense>
      )}
    </>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{children}</section>;
}
