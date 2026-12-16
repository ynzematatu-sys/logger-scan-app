import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Header } from '../components/common';

/** Printable sheet of test QR codes (content = logger number only). Test aid. */
export function QrSheet() {
  const [from, setFrom] = useState(1001);
  const [to, setTo] = useState(1024);
  const [codes, setCodes] = useState<{ n: string; url: string }[]>([]);
  useEffect(() => {
    const lo = Math.max(0, Math.min(from, to)), hi = Math.min(Math.max(from, to), lo + 199);
    const nums = Array.from({ length: hi - lo + 1 }, (_, i) => String(lo + i));
    Promise.all(nums.map(async (n) => ({ n, url: await QRCode.toDataURL(n, { margin: 1, width: 240, errorCorrectionLevel: 'M' }) })))
      .then(setCodes);
  }, [from, to]);
  return (
    <>
      <div className="no-print"><Header title="Test-QR-codes" back="/test" /></div>
      <main>
        <div className="no-print card card-test">
          <p className="small">QR-codes om het scannen te testen. Elke code bevat alleen het loggernummer. Open deze pagina op een pc
            (of print hem) en scan met de telefoon. Maximaal 200 per keer.</p>
          <div className="row">
            <label className="field"><span>Van</span><input type="number" value={from} onChange={(e) => setFrom(Number(e.target.value))} /></label>
            <label className="field"><span>Tot en met</span><input type="number" value={to} onChange={(e) => setTo(Number(e.target.value))} /></label>
          </div>
          <button className="btn" onClick={() => window.print()}>🖨️ Afdrukken</button>
        </div>
        <div className="qr-grid">
          {codes.map((c) => (
            <figure key={c.n} className="qr-item"><img src={c.url} alt={`QR ${c.n}`} /><figcaption>{c.n}</figcaption></figure>
          ))}
        </div>
      </main>
    </>
  );
}
