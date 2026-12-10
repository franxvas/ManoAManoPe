import { useState } from 'react';

import { api, type Appeal } from '../api';
import { Badge, CODE_LABEL, Status, fmt, useLoad } from '../ui';

export function AppealsPage() {
  const [filter, setFilter] = useState<'pending' | 'accepted' | 'rejected'>('pending');
  const { data, error, loading, reload } = useLoad(() => api.appeals(filter), [filter]);
  const [answering, setAnswering] = useState<{ appeal: Appeal; accept: boolean } | null>(null);
  const [response, setResponse] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const close = () => { setAnswering(null); setResponse(''); };
  const submit = async () => {
    if (!answering) return;
    if (response.trim().length < 5) return setMsg('Escribe una respuesta de al menos 5 caracteres.');
    setBusy(true);
    setMsg('');
    try {
      await api.reviewAppeal(answering.appeal.id, answering.accept, response.trim());
      close();
      await reload();
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  };

  return (
    <>
      <div className="row between"><h2>Apelaciones</h2>
        <div className="row">{(['pending', 'accepted', 'rejected'] as const).map((s) => (
          <button key={s} className={filter === s ? 'tab active' : 'tab'} onClick={() => setFilter(s)}>
            {{ pending: 'Pendientes', accepted: 'Aceptadas', rejected: 'Rechazadas' }[s]}</button>))}</div></div>
      {msg && !answering && <p className="error" role="alert">{msg}</p>}
      <Status loading={loading} error={error} empty={data && data.length === 0 ? 'No hay apelaciones en esta lista.' : ''} />
      {data?.map((a) => (
        <article key={a.id} className="card">
          <div className="row between">
            <div><strong>{a.display_name}</strong> {a.username && <span className="muted">@{a.username}</span>}
              <div className="muted small">{a.email} · enviada {fmt(a.created_at)} · {a.total_reports} denuncias en total</div></div>
            <Badge tone="warn">{a.suspension_code ? (CODE_LABEL[a.suspension_code] ?? a.suspension_code) : 'suspendida'}</Badge>
          </div>
          <p className="small"><strong>Motivo de la suspensión:</strong> {a.suspension_reason ?? '—'} <span className="muted">({fmt(a.suspended_at)})</span></p>
          <p>“{a.message}”</p>
          {a.status === 'pending' ? (
            <div className="row end">
              <button className="danger" onClick={() => { setMsg(''); setAnswering({ appeal: a, accept: false }); }}>Rechazar</button>
              <button onClick={() => { setMsg(''); setAnswering({ appeal: a, accept: true }); }}>Aceptar y reactivar</button>
            </div>
          ) : <p className="muted small">{a.status === 'accepted' ? 'Aceptada' : 'Rechazada'}: {a.response} · {fmt(a.reviewed_at)}</p>}
        </article>
      ))}
      {answering && (
        <div className="overlay" role="dialog" aria-modal="true">
          <div className="dialog">
            <h3>{answering.accept ? 'Aceptar' : 'Rechazar'} la apelación de {answering.appeal.display_name}</h3>
            <textarea rows={4} maxLength={300} value={response} onChange={(e) => setResponse(e.target.value)}
              placeholder="Respuesta para la persona (obligatoria, la verá en la app)" />
            {msg && <p className="error">{msg}</p>}
            <div className="row end">
              <button className="ghost" onClick={close} disabled={busy}>Cancelar</button>
              <button className={answering.accept ? '' : 'danger'} onClick={() => void submit()} disabled={busy}>{busy ? 'Guardando…' : 'Confirmar'}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
