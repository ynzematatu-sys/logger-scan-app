import { useState, type ReactNode } from 'react';
import { ACCESS_CODE } from '../config/accessCode';
import { checkCode } from '../domain/accessCheck';

// Remembered per device, tied to the current code: changing the code asks for it again.
const KEY = 'access-ok';
const isUnlocked = () => localStorage.getItem(KEY) === ACCESS_CODE.hash;

export function AccessGate({ children }: { children: ReactNode }) {
  const [ok, setOk] = useState(isUnlocked);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  if (ok) return <>{children}</>;

  const submit = async () => {
    setBusy(true); setError(undefined);
    try {
      if (await checkCode(code, ACCESS_CODE)) { localStorage.setItem(KEY, ACCESS_CODE.hash); setOk(true); }
      else { setError('Onjuiste code.'); await new Promise((r) => setTimeout(r, 800)); }
    } catch (e) {
      setError((e as Error).message);
    } finally { setBusy(false); }
  };

  return (
    <div className="gate">
      <form className="card gate-card" onSubmit={(e) => { e.preventDefault(); if (code.trim()) submit(); }}>
        <h1 className="gate-title">Logger-scan <span className="test-badge">TEST</span></h1>
        <p className="muted small">Testomgeving. Vul de toegangscode in.</p>
        <label className="field"><span>Toegangscode</span>
          <input type="password" inputMode="numeric" autoComplete="off" autoFocus value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
        {error && <p className="warn-text">{error}</p>}
        <button className="btn primary big" disabled={busy || !code.trim()}>{busy ? 'Controleren…' : 'Openen'}</button>
      </form>
    </div>
  );
}
