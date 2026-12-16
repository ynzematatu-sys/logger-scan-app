import { Link, useParams } from 'react-router-dom';
import { repo } from '../../services';
import { summarizeMapping } from '../../domain/scanning';
import { mappingLabel } from '../../domain/types';
import { useCatalog, useRepo, useStatuses } from '../hooks';
import { Card, Header, StatusBadge } from '../components/common';

export function useMappingData(id: string) {
  const cat = useCatalog();
  const mapping = cat?.mappings.find((m) => m.id === id);
  const loggers = useRepo(() => repo.getLoggersInMapping(id), [id]) ?? [];
  const hung = loggers.filter((l) => l.status === 'opgehangen');
  const statuses = useStatuses(hung.map((l) => l.number).sort());
  const customer = cat?.customers.find((c) => c.id === mapping?.customerId);
  const hall = cat?.halls.find((h) => h.id === mapping?.hallId);
  const title = mapping ? `${hall?.name ?? ''} · ${mappingLabel(mapping)}` : 'Mapping';
  const summary = mapping ? summarizeMapping(mapping, hung, statuses) : undefined;
  return { cat, mapping, customer, hall, hung, statuses, summary, title };
}

export function MappingOverview() {
  const { id = '' } = useParams();
  const { mapping, customer, summary, title } = useMappingData(id);
  if (!mapping || !summary) return <Header title="Mapping" back="/monteur" />;
  return (
    <>
      <Header title={title} back="/monteur" />
      <main>
        <p className="muted">{customer?.name}</p>
        <div className={`banner ${summary.readyToLeave ? 'banner-ok' : 'banner-todo'}`}>
          {summary.readyToLeave
            ? '✅ Klaar om te vertrekken: alle posities gevuld en online.'
            : `Nog niet klaar: ${summary.empty} leeg, ${summary.offline.length} niet online.`}
        </div>
        <div className="stats">
          <div><b>{summary.filled}</b>/{summary.total}<small>gevuld</small></div>
          <div><b>{summary.empty}</b><small>leeg</small></div>
          <div className={summary.offline.length ? 'stat-bad' : ''}><b>{summary.offline.length}</b><small>offline</small></div>
        </div>
        <div className="actions">
          <Link className="btn primary big" to={`/mapping/${id}/ophangen`}>Ophangen</Link>
          <Link className="btn big" to={`/mapping/${id}/ophalen`}>Ophalen</Link>
        </div>
        <Card>
          <h3>Posities</h3>
          <table className="table">
            <thead><tr><th>Positie</th><th>Hoogte</th><th>Logger</th><th>Status</th></tr></thead>
            <tbody>
              {summary.rows.map((r) => (
                <tr key={r.position.code} className={!r.logger ? 'row-empty' : r.status?.state !== 'online' ? 'row-bad' : ''}>
                  <td>{r.position.code}</td>
                  <td>{r.position.height}</td>
                  <td>{r.logger?.number ?? <span className="muted">leeg</span>}</td>
                  <td>{r.logger ? <StatusBadge status={r.status} /> : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </main>
    </>
  );
}
