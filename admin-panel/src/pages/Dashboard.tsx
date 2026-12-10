import { api } from '../api';
import { Status, useLoad } from '../ui';

export function DashboardPage({ go }: { go: (tab: string, status?: string) => void }) {
  const { data, error, loading } = useLoad(() => api.dashboard(), []);
  if (!data) return <Status loading={loading} error={error} />;
  const cards: [string, number, string, string?][] = [
    ['Verificaciones pendientes', data.pending_verifications, 'verificaciones'],
    ['Publicaciones denunciadas', data.open_reports, 'denuncias'],
    ['Personas denunciadas', data.open_user_reports, 'personas'],
    ['Apelaciones pendientes', data.pending_appeals, 'apelaciones'],
    ['Cuentas suspendidas', data.suspended_users, 'usuarios', 'suspended'],
    ['Cuentas desactivadas', data.deactivated_users, 'usuarios', 'deactivated'],
    ['Usuarios en total', data.total_users, 'usuarios'],
  ];
  return (
    <>
      <h2>Resumen</h2>
      <div className="grid">
        {cards.map(([label, n, tab, st]) => (
          <button key={label} className="card stat" onClick={() => go(tab, st)}>
            <span className="num">{n}</span><span className="muted">{label}</span>
          </button>
        ))}
      </div>
    </>
  );
}
