import { useState } from 'react';

import { api, type Verification } from '../api';
import { Badge, ReasonDialog, Status, fmt, useLoad } from '../ui';

const KIND = { professional: 'Profesional', business: 'Negocio' } as const;
const DOC = { cv: 'CV', certificate: 'Certificado', ruc: 'RUC', license: 'Licencia', other: 'Otro' } as Record<string, string>;

export function VerificationsPage() {
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const { data, error, loading, reload } = useLoad(() => api.verifications(filter), [filter]);
  const [rejecting, setRejecting] = useState<Verification | null>(null);
  const [msg, setMsg] = useState('');

  const open = async (path: string) => {
    setMsg('');
    try { window.open(await api.signedUrl(path), '_blank', 'noopener,noreferrer'); }
    catch (e) { setMsg((e as Error).message); }
  };
  const approve = async (v: Verification) => {
    if (!window.confirm(`¿Aprobar la verificación ${KIND[v.kind].toLowerCase()} de ${v.display_name}?`)) return;
    try { await api.reviewVerification(v.id, true); await reload(); } catch (e) { setMsg((e as Error).message); }
  };

  return (
    <>
      <div className="row between"><h2>Verificaciones</h2>
        <div className="row">{(['pending', 'approved', 'rejected'] as const).map((s) => (
          <button key={s} className={filter === s ? 'tab active' : 'tab'} onClick={() => setFilter(s)}>
            {{ pending: 'Pendientes', approved: 'Aprobadas', rejected: 'Rechazadas' }[s]}</button>))}</div></div>
      {msg && <p className="error" role="alert">{msg}</p>}
      <Status loading={loading} error={error} empty={data && data.length === 0 ? 'No hay solicitudes en esta lista.' : ''} />
      {data?.map((v) => (
        <article key={v.id} className="card">
          <div className="row between">
            <div>
              <strong>{v.display_name}</strong> {v.username && <span className="muted">@{v.username}</span>}
              <div className="muted small">{v.email} · enviada {fmt(v.created_at)}</div>
            </div>
            <div className="row"><Badge tone="muted">{KIND[v.kind]}</Badge>
              {v.identity_verified ? <Badge tone="ok">DNI verificado</Badge> : <Badge tone="warn">Sin DNI verificado</Badge>}</div>
          </div>
          {v.message && <p>“{v.message}”</p>}
          {v.ruc && (
            <div className="ruc">
              <strong>SUNAT:</strong> {v.ruc.razon_social} · RUC {v.ruc.hint} ({v.ruc.tipo})
              <div className="row wrap">
                <Badge tone={v.ruc.estado === 'ACTIVO' ? 'ok' : 'bad'}>{v.ruc.estado}</Badge>
                <Badge tone={v.ruc.condicion === 'HABIDO' ? 'ok' : 'bad'}>{v.ruc.condicion}</Badge>
                {v.ruc.tipo === 'persona'
                  ? <Badge tone={v.ruc.owner_match ? 'ok' : 'bad'}>{v.ruc.owner_match ? 'DNI coincide con la cuenta' : 'DNI no coincide'}</Badge>
                  : <Badge tone="warn">Empresa: verifica la titularidad con los documentos</Badge>}
                {v.ruc.other_accounts > 0 && <Badge tone="bad">{v.ruc.other_accounts} otra(s) cuenta(s) usan este RUC</Badge>}
              </div>
              {v.ruc.direccion && <div className="muted small">{v.ruc.direccion}</div>}
            </div>)}
          {v.kind === 'business' && !v.ruc && <p className="muted small">Sin consulta a SUNAT registrada.</p>}
          <div className="row wrap">{v.documents.map((d) => (
            <button key={d.id} className="ghost" onClick={() => void open(d.path)}>{DOC[d.type] ?? d.type}: {d.name}</button>))}</div>
          {v.status === 'pending' ? (
            <div className="row end">
              <button className="danger" onClick={() => setRejecting(v)}>Rechazar</button>
              <button onClick={() => void approve(v)}>Aprobar</button>
            </div>
          ) : (
            <p className="muted small">{v.status === 'approved' ? 'Aprobada' : `Rechazada: ${v.reject_reason ?? ''}`} · {fmt(v.reviewed_at)}</p>
          )}
        </article>
      ))}
      {rejecting && (
        <ReasonDialog title={`Rechazar a ${rejecting.display_name}`} confirm="Rechazar" required onCancel={() => setRejecting(null)}
          onConfirm={async (reason) => { await api.reviewVerification(rejecting.id, false, reason); setRejecting(null); await reload(); }} />
      )}
    </>
  );
}
