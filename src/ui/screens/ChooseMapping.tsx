import { useState } from 'react';
import { Link } from 'react-router-dom';
import { mappingLabel } from '../../domain/types';
import { useCatalog } from '../hooks';
import { Card, Header } from '../components/common';

export function ChooseMapping() {
  const cat = useCatalog();
  const [customerId, setCustomerId] = useState<string>();
  const [hallId, setHallId] = useState<string>();
  if (!cat) return <Header title="Mapping kiezen" back="/" />;
  const halls = cat.halls.filter((h) => h.customerId === customerId);
  const mappings = cat.mappings.filter((m) => m.hallId === hallId);
  return (
    <>
      <Header title="Mapping kiezen" back="/" />
      <main>
        <Card>
          <h3>1. Klant</h3>
          <div className="choice-list">
            {cat.customers.map((c) => (
              <button key={c.id} className={`choice ${c.id === customerId ? 'selected' : ''}`}
                onClick={() => { setCustomerId(c.id); setHallId(undefined); }}>{c.name}</button>
            ))}
          </div>
        </Card>
        {customerId && (
          <Card>
            <h3>2. Hal</h3>
            <div className="choice-list">
              {halls.map((h) => (
                <button key={h.id} className={`choice ${h.id === hallId ? 'selected' : ''}`} onClick={() => setHallId(h.id)}>{h.name}</button>
              ))}
              {!halls.length && <p className="muted">Geen hallen voor deze klant.</p>}
            </div>
          </Card>
        )}
        {hallId && (
          <Card>
            <h3>3. Mapping</h3>
            <div className="choice-list">
              {mappings.map((m) => (
                <Link key={m.id} className="choice" to={`/mapping/${m.id}`}>{mappingLabel(m)} · {m.positions.length} posities</Link>
              ))}
              {!mappings.length && <p className="muted">Nog geen mapping voor deze hal. Maak er een aan via Mappingen.</p>}
            </div>
          </Card>
        )}
      </main>
    </>
  );
}
