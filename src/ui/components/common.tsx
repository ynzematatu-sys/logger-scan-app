import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { LoggerStatus } from '../../domain/types';
import type { ScanWarning } from '../../domain/scanning';

export function Header({ title, back }: { title: string; back?: string }) {
  return (
    <header className="topbar">
      {back ? <Link to={back} className="back" aria-label="Terug">‹</Link> : <span className="back" />}
      <h1>{title}</h1>
      <span className="test-badge" title="Testomgeving – nepdata">TEST</span>
    </header>
  );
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

/** Manual logger number entry. Step 2 adds the camera scanner next to it. */
export function LoggerInput({ onSubmit, disabled, label = 'Loggernummer' }: {
  onSubmit: (value: string) => void; disabled?: boolean; label?: string;
}) {
  const [value, setValue] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!disabled) ref.current?.focus(); }, [disabled]);
  return (
    <form className="inline-form" onSubmit={(e) => { e.preventDefault(); if (value.trim()) { onSubmit(value); setValue(''); } }}>
      <label>
        <span>{label}</span>
        <input ref={ref} value={value} onChange={(e) => setValue(e.target.value)} inputMode="numeric"
          autoComplete="off" placeholder="bijv. 1023" disabled={disabled} />
      </label>
      <button type="submit" className="btn primary" disabled={disabled || !value.trim()}>OK</button>
    </form>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{children}</section>;
}
