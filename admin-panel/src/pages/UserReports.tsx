import { useState } from 'react';

import { api, type UserReport } from '../api';
import { Badge, CODE_LABEL, ReasonDialog, Status, fmt, useLoad } from '../ui';

const REASON: Record<string, string> = {
  estafa: 'Estafa', suplantacion: 'Suplantación', acoso: 'Acoso', ofensivo: 'Ofensivo', spam: 'Spam', otro: 'Otro',
};

export function UserReportsPage() {
  const [filter, setFilter] = useState<'open' | 'upheld' | 'dismissed'>('open');
  const { data, error, loading, reload } = useLoad(() => api.userReports(filter), [filter]);
  const [suspending, setSuspending] = useState<UserReport | null>(null);
  const [msg, setMsg] = useState('');

  const dismiss = async (r: UserReport) => {
    if (!window.confirm(`¿Descartar las denuncias contra ${r.display_name}?`)) return;
    setMsg('');
    try { await api.resolveUserReport(r.user_id, 'dismiss'); await reload(); } catch (e) { setMsg((e as Error).message); }
  };

  return (
    <>
      <div className="row between"><h2>Personas denunciadas</h2>
        <div className="row">{(['open', 'upheld', 'dismissed'] as const).map((s) => (
          <button key={s} className={filter === s ? 'tab active' : 'tab'} onClick={() => setFilter(s)}>
            {{ open: 'Abiertas', upheld: 'Fundadas', dismissed: 'Descartadas' }[s]}</button>))}</div></div>
      {msg && <p className="error" role="alert">{msg}</p>}
      <Status loading={loading} error={error} empty={data && data.length === 0 ? 'No hay denuncias en esta lista.' : ''} />
      {data?.map((r) => (
        <article key={r.user_id} className="card">
          <div className="row between">
            <div><strong>{r.display_name}</strong> {r.username && <span className="muted">@{r.username}</span>}
              <div className="muted small">{r.email} · {r.published_listings} publicaciones activas · última denuncia {fmt(r.last_report)}</div></div>
            <div className="row">
              <Badge tone={r.account_status === 'suspended' ? 'bad' : 'ok'}>{r.account_status === 'suspended' ? 'Suspendida' : 'Activa'}</Badge>
              <Badge tone="bad">{r.reports} {r.reports === 1 ? 'denuncia' : 'denuncias'}</Badge>
            </div>
          </div>
          {r.suspension_code === 'denuncias' && (
            <p className="small"><Badge tone="warn">{CODE_LABEL.denuncias}</Badge> La cuenta se suspendió sola al llegar a 5 denuncias de personas verificadas.
              Si descartas las denuncias, se reactiva.</p>)}
          <ul>{r.items.map((i, k) => (
            <li key={k}><strong>{REASON[i.reason] ?? i.reason}</strong> — {i.details || 'sin detalle'} <span className="muted small">({i.reporter}, {fmt(i.at)})</span>
              {i.evidence && i.evidence.length > 0 && (
                <details>
                  <summary className="small">Conversación denunciada ({i.evidence.length} mensajes)</summary>
                  <div className="evidence">{i.evidence.map((m, n) => (
                    <p key={n} className={m.from === 'denunciado' ? 'msg bad' : 'msg'}>
                      <span className="muted small">{m.from === 'denunciado' ? 'Denunciado' : 'Denunciante'} · {fmt(m.at)}</span><br />
                      {m.type === 'text' ? m.body : `[${m.type}]`}
                    </p>))}</div>
                </details>)}
            </li>))}</ul>
          {filter === 'open' && !r.is_admin && (
            <div className="row end">
              <button className="ghost" onClick={() => void dismiss(r)}>Descartar</button>
              <button className="danger" onClick={() => setSuspending(r)}>Suspender cuenta</button>
            </div>)}
        </article>
      ))}
      {suspending && (
        <ReasonDialog title={`Suspender a ${suspending.display_name}`} confirm="Suspender" required withCode onCancel={() => setSuspending(null)}
          onConfirm={async (reason, code) => { await api.resolveUserReport(suspending.user_id, 'suspend', code, reason); setSuspending(null); await reload(); }} />
      )}
      <p className="muted small">Suspender pausa las publicaciones de la persona y le avisa el motivo. Si el tipo no es fraude, podrá apelar desde la app.</p>
    </>
  );
}
