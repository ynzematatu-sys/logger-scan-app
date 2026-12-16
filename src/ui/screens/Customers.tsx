import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { repo } from '../../services';
import { newId } from '../../domain/ids';
import { useCatalog } from '../hooks';
import { Card, Header } from '../components/common';

export function Customers() {
  const cat = useCatalog();
  const nav = useNavigate();
  const [name, setName] = useState('');
  const [hallFor, setHallFor] = useState<string>();
  const [hall, setHall] = useState({ name: '', w: 40, l: 25 });
  if (!cat) return <Header title="Klanten en hallen" back="/" />;

  const addCustomer = async () => {
    if (!name.trim()) return;
    const id = newId();
    await repo.saveCustomer({ id, name: name.trim() });
    setName(''); setHallFor(id);
  };
  const addHall = async (customerId: string) => {
    if (!hall.name.trim()) return;
    const id = newId();
    await repo.saveHall({ id, customerId, name: hall.name.trim(), widthM: hall.w, lengthM: hall.l, racks: [], fixedPoints: [], positions: [] });
    nav(`/hal/${id}`);
  };

  return (
    <>
      <Header title="Klanten en hallen" back="/" />
      <main>
        <Card>
          <h3>Nieuwe klant</h3>
          <form className="inline-form" onSubmit={(e) => { e.preventDefault(); addCustomer(); }}>
            <label><span>Naam</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Klantnaam" /></label>
            <button className="btn primary" disabled={!name.trim()}>Toevoegen</button>
          </form>
        </Card>
        {cat.customers.map((c) => {
          const halls = cat.halls.filter((h) => h.customerId === c.id);
          return (
            <Card key={c.id}>
              <div className="row space">
                <h3>{c.name}</h3>
                <button className="btn link" onClick={async () => {
                  const n = prompt('Nieuwe naam', c.name); if (n?.trim()) await repo.saveCustomer({ ...c, name: n.trim() });
                }}>Naam wijzigen</button>
              </div>
              <div className="choice-list">
                {halls.map((h) => (
                  <Link key={h.id} className="choice" to={`/hal/${h.id}`}>
                    {h.name} <span className="muted small">· {h.widthM}×{h.lengthM} m · {h.racks.length} stellingen · {h.positions.length} posities</span>
                  </Link>
                ))}
              </div>
              {hallFor === c.id ? (
                <form className="new-hall" onSubmit={(e) => { e.preventDefault(); addHall(c.id); }}>
                  <label className="field"><span>Naam hal</span><input autoFocus value={hall.name} onChange={(e) => setHall({ ...hall, name: e.target.value })} placeholder="bijv. Hal 2" /></label>
                  <div className="row">
                    <label className="field"><span>Breedte (m)</span><input type="number" value={hall.w} onChange={(e) => setHall({ ...hall, w: Number(e.target.value) })} /></label>
                    <label className="field"><span>Lengte (m)</span><input type="number" value={hall.l} onChange={(e) => setHall({ ...hall, l: Number(e.target.value) })} /></label>
                  </div>
                  <div className="actions">
                    <button className="btn primary" disabled={!hall.name.trim()}>Hal aanmaken en tekenen</button>
                    <button type="button" className="btn" onClick={() => setHallFor(undefined)}>Annuleren</button>
                  </div>
                </form>
              ) : (
                <button className="btn" style={{ marginTop: 10 }} onClick={() => { setHallFor(c.id); setHall({ name: '', w: 40, l: 25 }); }}>+ Hal</button>
              )}
            </Card>
          );
        })}
      </main>
    </>
  );
}
