import { api } from '../api';
import { Status, fmt, useLoad } from '../ui';

export function AuditPage() {
  const { data, error, loading } = useLoad(() => api.audit(), []);
  return (
    <>
      <h2>Registro de acciones</h2>
      <Status loading={loading} error={error} empty={data && data.length === 0 ? 'Aún no hay acciones registradas.' : ''} />
      {data && data.length > 0 && (
        <div className="tablewrap"><table>
          <thead><tr><th>Fecha</th><th>Admin</th><th>Acción</th><th>Objetivo</th><th>Detalle</th></tr></thead>
          <tbody>{data.map((a) => (
            <tr key={a.id}><td>{fmt(a.created_at)}</td><td>{a.admin}</td><td>{a.action}</td>
              <td className="small">{a.target_type} {a.target_id?.slice(0, 8)}</td>
              <td className="small">{Object.entries(a.details).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `${k}: ${String(v)}`).join(' · ')}</td></tr>))}</tbody>
        </table></div>
      )}
    </>
  );
}
