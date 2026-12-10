import type { Session } from '@supabase/supabase-js';
import { useEffect, useState, type FormEvent } from 'react';

import { api } from './api';
import { AuditPage } from './pages/Audit';
import { DashboardPage } from './pages/Dashboard';
import { AppealsPage } from './pages/Appeals';
import { ReportsPage } from './pages/Reports';
import { UserReportsPage } from './pages/UserReports';
import { UsersPage } from './pages/Users';
import { VerificationsPage } from './pages/Verifications';
import { configured, supabase } from './supabase';

const TABS = [
  ['inicio', 'Resumen'],
  ['verificaciones', 'Verificaciones'],
  ['denuncias', 'Publicaciones denunciadas'],
  ['personas', 'Personas denunciadas'],
  ['apelaciones', 'Apelaciones'],
  ['usuarios', 'Usuarios'],
  ['registro', 'Registro'],
] as const;
type Tab = (typeof TABS)[number][0];

function Login({ notice }: { notice: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(notice);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (err) { setError('Correo o contraseña incorrectos.'); setBusy(false); return; }
    // Comprobación en el servidor: una cuenta normal no pasa de aquí.
    try {
      if (!(await api.isAdmin())) {
        await supabase.auth.signOut();
        setError('Esta cuenta no tiene acceso al panel.');
      }
    } catch {
      await supabase.auth.signOut();
      setError('No se pudo comprobar el acceso. Inténtalo otra vez.');
    }
    setBusy(false);
  };

  return (
    <main className="login">
      <form onSubmit={submit} className="card">
        <h1>Mano a Mano · Administración</h1>
        <p className="muted">Acceso solo para el equipo autorizado.</p>
        <label>Correo<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required /></label>
        <label>Contraseña<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  );
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [tab, setTab] = useState<Tab>('inicio');
  const [userFilter, setUserFilter] = useState<'' | 'active' | 'deactivated' | 'suspended'>('');

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setAdmin(false); return; }
    let live = true;
    api.isAdmin().then((v) => { if (live) setAdmin(v); }).catch(() => { if (live) setAdmin(false); });
    return () => { live = false; };
  }, [session]);

  if (!configured) {
    return <main className="login"><div className="card"><h1>Falta configurar</h1>
      <p>Define <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> (ver <code>.env.example</code>).</p></div></main>;
  }
  if (!ready) return <p className="muted pad">Cargando…</p>;
  if (!session || !admin) return <Login notice="" />;

  return (
    <div className="shell">
      <header>
        <strong>Mano a Mano · Administración</strong>
        <nav>
          {TABS.map(([id, label]) => (
            <button key={id} className={tab === id ? 'tab active' : 'tab'} onClick={() => { setUserFilter(''); setTab(id); }}>{label}</button>
          ))}
        </nav>
        <div className="row">
          <span className="muted small">{session.user.email}</span>
          <button className="ghost" onClick={() => void supabase.auth.signOut()}>Salir</button>
        </div>
      </header>
      <main className="content">
        {tab === 'inicio' && <DashboardPage go={(t, st) => { setUserFilter((st ?? '') as typeof userFilter); setTab(t as Tab); }} />}
        {tab === 'verificaciones' && <VerificationsPage />}
        {tab === 'denuncias' && <ReportsPage />}
        {tab === 'personas' && <UserReportsPage />}
        {tab === 'apelaciones' && <AppealsPage />}
        {tab === 'usuarios' && <UsersPage key={userFilter} initialStatus={userFilter} />}
        {tab === 'registro' && <AuditPage />}
      </main>
    </div>
  );
}
