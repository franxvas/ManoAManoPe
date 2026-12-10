import { useCallback, useEffect, useState, type ReactNode } from 'react';

import type { SuspensionCode } from './api';

export const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(async () => {
    setLoading(true);
    setError('');
    try { setData(await load()); } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }, deps);
  useEffect(() => { void run(); }, [run]);
  return { data, error, loading, reload: run };
}

export function Badge({ tone, children }: { tone: 'ok' | 'warn' | 'bad' | 'muted'; children: ReactNode }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function Status({ loading, error, empty }: { loading: boolean; error: string; empty?: string }) {
  if (loading) return <p className="muted">Cargando…</p>;
  if (error) return <p className="error" role="alert">{error}</p>;
  return empty ? <p className="muted">{empty}</p> : null;
}

// Diálogo para acciones que exigen motivo (rechazar, suspender).
export const CODE_LABEL: Record<string, string> = {
  fraude: 'Fraude (sin apelación)', incumplimiento: 'Incumplimiento', spam: 'Spam', otro: 'Otro',
  denuncias: 'Preventiva (5 denuncias)',
};

export const SUSPENSION_CODES = [
  ['incumplimiento', 'Incumplimiento de normas (se puede apelar)'],
  ['spam', 'Spam o abuso (se puede apelar)'],
  ['otro', 'Otro motivo (se puede apelar)'],
  ['fraude', 'Fraude o estafa (definitiva, sin apelación)'],
] as const;

// Diálogo para acciones que exigen motivo (rechazar, suspender). Con `withCode` pide también el tipo de suspensión.
export function ReasonDialog(props: {
  title: string; confirm: string; required: boolean; withCode?: boolean; onCancel: () => void;
  onConfirm: (reason: string, code: SuspensionCode) => Promise<void>;
}) {
  const [reason, setReason] = useState('');
  const [code, setCode] = useState<SuspensionCode>('incumplimiento');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    if (props.required && reason.trim().length < 5) return setError('Escribe un motivo de al menos 5 caracteres.');
    setBusy(true);
    try { await props.onConfirm(reason.trim(), code); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <div className="overlay" role="dialog" aria-modal="true">
      <div className="dialog">
        <h3>{props.title}</h3>
        {props.withCode && (
          <label>Tipo de suspensión
            <select value={code} onChange={(e) => setCode(e.target.value as SuspensionCode)}>
              {SUSPENSION_CODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        )}
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={4} maxLength={300}
          placeholder={props.required ? 'Motivo (obligatorio, lo verá la persona)' : 'Nota (opcional)'} />
        {error && <p className="error">{error}</p>}
        <div className="row end">
          <button className="ghost" onClick={props.onCancel} disabled={busy}>Cancelar</button>
          <button className="danger" onClick={submit} disabled={busy}>{busy ? 'Guardando…' : props.confirm}</button>
        </div>
      </div>
    </div>
  );
}
