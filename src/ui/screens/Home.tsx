import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getTechnician, setTechnician, statusSource } from '../../services';
import { Card, Header } from '../components/common';

export function Home() {
  const [name, setName] = useState(getTechnician());
  return (
    <>
      <Header title="Logger-scan" />
      <main>
        <Card>
          <label className="field">
            <span>Naam monteur (komt in de scanlog)</span>
            <input value={name} onChange={(e) => { setName(e.target.value); setTechnician(e.target.value); }} placeholder="Je naam" />
          </label>
        </Card>
        <h2>Monteur</h2>
        <nav className="tiles">
          <Link className="tile" to="/monteur">📍 Ophangen / ophalen<small>Kies klant, hal en mapping</small></Link>
        </nav>
        <h2>Consultant &amp; kantoor</h2>
        <nav className="tiles">
          <Link className="tile" to="/klanten">🏭 Klanten en hallen<small>Plattegrond tekenen en posities voorstellen</small></Link>
          <Link className="tile" to="/mappingen">🗂️ Mappingen<small>Overzicht en nieuwe mapping</small></Link>
          <Link className="tile" to="/register">📋 Loggerregister<small>Status, scanlog, CSV</small></Link>
          <Link className="tile" to="/instellingen">⚙️ Positieregels<small>Voorlopige waarden (placeholders)</small></Link>
        </nav>
        <h2>Test</h2>
        <nav className="tiles">
          <Link className="tile tile-test" to="/test">🧪 Testpaneel<small>{statusSource.name}: online/offline zetten, data resetten</small></Link>
        </nav>
        <p className="muted small">Testomgeving: alle klanten, hallen en loggers zijn verzonnen. Gegevens staan alleen in deze browser.</p>
      </main>
    </>
  );
}
