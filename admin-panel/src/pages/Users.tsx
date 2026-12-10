import { useState } from 'react';

import { api, type AccountStatus, type AdminUser } from '../api';
import { Badge, CODE_LABEL, ReasonDialog, Status, fmt, useLoad } from '../ui';

const TONE = { active: 'ok', deactivated: 'muted', suspended: 'bad' } as const;
const LABEL = { active: 'Activa', deactivated: 'Desactivada', suspended: 'Suspendida' } as const;

export function UsersPage() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<AccountStatus | ''>('');
  const { data, error, loading, reload } = useLoad(() => api.users(query, status || null), [query, status]);
  const [suspending, setSuspending] = useState<AdminUser | null>(null);
  const [deleting, setDeleting] = useState<AdminUser | null>(null);
  const [ok, setOk] = useState('');
  const [msg, setMsg] = useState('');

  const askDelete = (u: AdminUser) => {
    setMsg(''); setOk('');
    if (window.confirm(`¿Eliminar la cuenta de ${u.display_name} (${u.email})? Esta acción no se puede deshacer.`)) setDeleting(u);
  };

  const setState = async (u: AdminUser, next: AccountStatus) => {
    setMsg('');
    const text = next === 'active' ? `¿Reactivar la cuenta de ${u.display_name}?` : `¿Desactivar la cuenta de ${u.display_name}?`;
    if (!window.confirm(text)) return;
    try { await api.setStatus(u.id, next); await reload(); } catch (e) { setMsg((e as Error).message); }
  };

  return (
    <>
      <h2>Usuarios</h2>
      <form className="row wrap" onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()); }}>
        <input placeholder="Buscar por nombre, @usuario o correo" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={status} onChange={(e) => setStatus(e.target.value as AccountStatus | '')}>
          <option value="">Todos los estados</option><option value="active">Activas</option>
          <option value="deactivated">Desactivadas</option><option value="suspended">Suspendidas</option>
        </select>
        <button>Buscar</button>
      </form>
      {msg && <p className="error" role="alert">{msg}</p>}
      {ok && <p className="ok" role="status">{ok}</p>}
      <Status loading={loading} error={error} empty={data && data.length === 0 ? 'Sin resultados.' : ''} />
      {data && data.length > 0 && (
        <div className="tablewrap"><table>
          <thead><tr><th>Usuario</th><th>Correo</th><th>Verificación</th><th>Estado</th><th>Última actividad</th><th /></tr></thead>
          <tbody>{data.map((u) => (
            <tr key={u.id}>
              <td><strong>{u.display_name}</strong>{u.username && <div className="muted small">@{u.username}</div>}{u.is_admin && <Badge tone="warn">Admin</Badge>}</td>
              <td>{u.email}</td>
              <td className="row wrap">{u.verified && <Badge tone="ok">DNI</Badge>}{u.professional_verified && <Badge tone="ok">Profesional</Badge>}
                {u.business_verified && <Badge tone="ok">Negocio</Badge>}{!u.verified && !u.professional_verified && !u.business_verified && <span className="muted">—</span>}</td>
              <td><Badge tone={TONE[u.status]}>{LABEL[u.status]}</Badge>{u.suspension_code && <div className="small">{CODE_LABEL[u.suspension_code] ?? u.suspension_code}</div>}{u.status_reason && <div className="muted small">{u.status_reason}</div>}</td>
              <td>{fmt(u.last_active_at)}</td>
              <td className="row end">{!u.is_admin && (u.status === 'active'
                ? <><button className="ghost" onClick={() => void setState(u, 'deactivated')}>Desactivar</button><button className="danger" onClick={() => setSuspending(u)}>Suspender</button></>
                : <button onClick={() => void setState(u, 'active')}>Reactivar</button>)}{!u.is_admin && <button className="danger" onClick={() => askDelete(u)}>Eliminar</button>}</td>
            </tr>))}</tbody>
        </table></div>
      )}
      {suspending && (
        <ReasonDialog title={`Suspender a ${suspending.display_name}`} confirm="Suspender" required withCode onCancel={() => setSuspending(null)}
          onConfirm={async (reason, code) => { await api.setStatus(suspending.id, 'suspended', reason, code); setSuspending(null); await reload(); }} />
      )}
      {deleting && (
        <ReasonDialog title={`Eliminar a ${deleting.display_name}`} confirm="Eliminar cuenta" required onCancel={() => setDeleting(null)}
          onConfirm={async (reason) => {
            const r = await api.deleteUser(deleting.id, reason);
            setOk(r.result === 'deleted'
              ? `La cuenta de ${deleting.display_name} se eliminó.`
              : `La cuenta de ${deleting.display_name} tiene tratos o registros que otras personas necesitan, así que quedó anonimizada y sin acceso.`);
            setDeleting(null); await reload();
          }} />
      )}
      <p className="muted small">Eliminar borra la cuenta y lo suyo. Si tiene tratos o solicitudes con otras personas, se anonimiza (sin nombre, foto ni correo) para no romper esos registros. Suspender pausa todas las publicaciones de la persona. Desactivar no las toca. Una cuenta desactivada por inactividad (90 días) la reactiva su dueña al iniciar sesión.</p>
    </>
  );
}
