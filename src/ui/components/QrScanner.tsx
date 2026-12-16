import { useEffect, useRef, useState } from 'react';
import { BrowserQRCodeReader, type IScannerControls } from '@zxing/browser';
import { parseLoggerQr } from '../../domain/scanning';

/**
 * Full-screen camera scanner (rear camera). Calls onScan with the logger number.
 * continuous: keep the camera open for the next logger (used when picking up).
 */
export function QrScanner({ onScan, onClose, continuous = false, hint, feedback }: {
  onScan: (loggerNumber: string) => void;
  onClose: () => void;
  continuous?: boolean;
  hint?: string;
  feedback?: { text: string; ok: boolean };
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string>();
  const [last, setLast] = useState<string>();
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    let controls: IScannerControls | undefined;
    let stopped = false;
    let lastCode = '';
    let lastTime = 0;

    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError('De camera werkt alleen via https (of op localhost). Open de app via de https-link, of typ het nummer in.');
      return;
    }
    const reader = new BrowserQRCodeReader(undefined, { delayBetweenScanAttempts: 150 });
    reader
      .decodeFromConstraints({ video: { facingMode: { ideal: 'environment' } }, audio: false }, videoRef.current!, (result) => {
        if (!result || stopped) return;
        const number = parseLoggerQr(result.getText());
        const now = Date.now();
        if (!number) { setLast(`Geen loggernummer in QR: "${result.getText().slice(0, 40)}"`); return; }
        if (number === lastCode && now - lastTime < 3000) return; // same code still in view
        lastCode = number; lastTime = now;
        navigator.vibrate?.(80);
        setLast(`Gescand: ${number}`);
        if (!continuous) { stopped = true; controls?.stop(); }
        onScanRef.current(number);
      })
      .then((c) => { controls = c; if (stopped) c.stop(); })
      .catch((e: unknown) => {
        const name = (e as { name?: string })?.name;
        setError(
          name === 'NotAllowedError' ? 'Geen toegang tot de camera. Sta cameratoegang toe in de browserinstellingen, of typ het nummer in.'
          : name === 'NotFoundError' ? 'Geen camera gevonden op dit apparaat.'
          : `Camera kon niet starten (${name ?? String(e)}).`,
        );
      });
    return () => { stopped = true; controls?.stop(); };
  }, [continuous]);

  return (
    <div className="scanner" role="dialog" aria-label="QR-code scannen">
      <div className="scanner-top">
        <span>{hint ?? 'Richt de camera op de QR-code van de logger'}</span>
        <button className="btn" onClick={onClose}>Sluiten</button>
      </div>
      {error ? <p className="scanner-error">{error}</p> : (
        <div className="scanner-view">
          <video ref={videoRef} muted playsInline />
          <div className="scanner-frame" />
        </div>
      )}
      {last && <p className="scanner-last">{last}</p>}
      {feedback && <p className={`scanner-feedback ${feedback.ok ? 'ok' : 'bad'}`}>{feedback.text}</p>}
    </div>
  );
}
