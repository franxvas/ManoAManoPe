import { useState } from 'react';

import { api, type Report } from '../api';
import { Badge, ReasonDialog, Status, fmt, useLoad } from '../ui';

export function ReportsPage() {
  const [filter, setFilter] = useState<'open' | 'upheld' | 'dismissed'>('open');
  const { data, error, loading, reload } = useLoad(() => api.reports(filter), [filter]);
  const [pausing, setPausing] = useState<Report | null>(null);
  const [msg, setMsg] = useState('');

  const act = async (r: Report, action: 'dismiss' | 'restore') => {
    setMsg('');
    try { await api.resolveReport(r.listing_id, action); await reload(); } catch (e) { setMsg((e as Error).message); }
  };

  return (
    <>
      <div className="row between"><h2>Denuncias</h2>
        <div className="row">{(['open', 'upheld', 'dismissed'] as const).map((s) => (
          <button key={s} className={filter === s ? 'tab active' : 'tab'} onClick={() => setFilter(s)}>
            {{ open: 'Abiertas', upheld: 'Fundadas', dismissed: 'Descartadas' }[s]}</button>))}</div></div>
      {msg && <p className="error" role="alert">{msg}</p>}
      <Status loading={loading} error={error} empty={data && data.length === 0 ? 'No hay denuncias en esta lista.' : ''} />
      {data?.map((r) => (
        <article key={r.listing_id} className="card">
          <div className="row between">
            <div><strong>{r.title}</strong>
              <div className="muted small">de {r.owner_name}{r.owner_username ? ` (@${r.owner_username})` : ''} · última denuncia {fmt(r.last_report)}</div></div>
            <div className="row"><Badge tone={r.listing_status === 'paused' ? 'warn' : 'muted'}>{r.listing_status === 'paused' ? 'Pausada' : r.listing_status}</Badge>
              <Badge tone="bad">{r.reports} {r.reports === 1 ? 'denuncia' : 'denuncias'}</Badge></div>
          </div>
          <ul>{r.items.map((i, k) => (
            <li key={k}><strong>{i.reason}</strong> — {i.details || 'sin detalle'} <span className="muted small">({i.reporter}, {fmt(i.at)})</span></li>))}</ul>
          {filter === 'open' && (
            <div className="row end">
              <button className="ghost" onClick={() => void act(r, 'dismiss')}>Descartar</button>
              <button className="ghost" onClick={() => void act(r, 'restore')}>Descartar y republicar</button>
              <button className="danger" onClick={() => setPausing(r)}>Confirmar y pausar</button>
            </div>)}
        </article>
      ))}
      {pausing && (
        <ReasonDialog title={`Pausar "${pausing.title}"`} confirm="Pausar" required={false} onCancel={() => setPausing(null)}
          onConfirm={async (note) => { await api.resolveReport(pausing.listing_id, 'pause', note); setPausing(null); await reload(); }} />
      )}
    </>
  );
}
