import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { Platform } from 'react-native';

import { isSupabaseConfigured, supabase } from '@/lib/supabase';

interface AuthResult { error?: string; needsConfirmation?: boolean }

export type AccountState = 'active' | 'deactivated' | 'suspended';

/** Datos de una suspensión que la persona necesita ver para poder apelar. */
export interface AccountInfo {
  code: string | null;
  canAppeal: boolean;
  appealStatus: 'pending' | 'accepted' | 'rejected' | null;
  appealResponse: string | null;
}

interface AuthContextValue {
  session: Session | null;
  loading: boolean;
  isGuest: boolean;
  isAuthenticated: boolean;
  backendReady: boolean;
  /** Estado de la cuenta en el servidor. 'active' mientras se consulta o sin sesión real. */
  accountState: AccountState;
  accountReason: string | null;
  accountInfo: AccountInfo;
  reactivateAccount: () => Promise<AuthResult>;
  submitAppeal: (message: string) => Promise<AuthResult>;
  refreshAccount: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (name: string, email: string, password: string) => Promise<AuthResult>;
  signInWithGoogle: () => Promise<AuthResult>;
  /** Entró con Google y aún no creó su contraseña propia. */
  needsPassword: boolean;
  createPassword: (password: string) => Promise<AuthResult>;
  recoverPassword: (email: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  continueAsGuest: () => void;
}

// Cierra la ventana del navegador cuando Google devuelve a la app (necesario en web).
WebBrowser.maybeCompleteAuthSession();

// Dirección a la que Supabase devuelve a la persona desde los enlaces del correo y desde Google.
// Debe estar en Supabase → Authentication → URL Configuration → Redirect URLs.
const redirectUrl = (path: string) =>
  Platform.OS === 'web' ? `${globalThis.location?.origin ?? ''}/${path}` : Linking.createURL(path);

/** Lee la sesión que Supabase deja en la dirección de retorno (móvil: los enlaces no se procesan solos). */
async function handleAuthUrl(url: string) {
  if (!supabase || Platform.OS === 'web') return;
  if (!/access_token=|[?&]code=/.test(url)) return;
  const params = new URLSearchParams(url.split('#')[1] ?? url.split('?')[1] ?? '');
  const code = params.get('code');
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (code) await supabase.auth.exchangeCodeForSession(code).catch(() => {});
  else if (accessToken && refreshToken) await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken }).catch(() => {});
  if (params.get('type') === 'recovery') router.replace('/(auth)/reset-password');
}

const NO_ACCOUNT_INFO: AccountInfo = { code: null, canAppeal: false, appealStatus: null, appealResponse: null };
const AuthContext = createContext<AuthContextValue | null>(null);
// Recuerda que la persona eligió "Explorar como invitado" para no volver a la bienvenida al recargar.
const GUEST_KEY = 'mano.guest';

export function AuthProvider({ children }: PropsWithChildren) {
  const cache = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [accessMode, setAccessMode] = useState<'none' | 'guest' | 'demo'>('none');
  const [guestChecked, setGuestChecked] = useState(false);
  // Se guarda junto al usuario al que pertenece: si cambia la sesión, el estado anterior deja de valer.
  const [account, setAccount] = useState<{ uid: string; state: AccountState; reason: string | null; info: AccountInfo } | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(GUEST_KEY)
      .then((value) => { if (value === '1') setAccessMode((mode) => (mode === 'none' ? 'guest' : mode)); })
      .catch(() => {})
      .finally(() => setGuestChecked(true));
  }, []);

  // Enlaces que abren la app: confirmación de correo, recuperar contraseña y vuelta de Google.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    void Linking.getInitialURL().then((url) => { if (url) void handleAuthUrl(url); });
    const sub = Linking.addEventListener('url', ({ url }) => void handleAuthUrl(url));
    return () => sub.remove();
  }, []);

  const continueAsGuest = useCallback(() => {
    setAccessMode('guest');
    void AsyncStorage.setItem(GUEST_KEY, '1').catch(() => {});
  }, []);

  useEffect(() => {
    if (!supabase) return;

    // Carga la sesión inicial desde el storage local
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    // Escucha cambios de sesión incluyendo PASSWORD_RECOVERY
    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      // Cuando Supabase procesa el deep-link de reset-password,
      // emite PASSWORD_RECOVERY con una sesión temporal. Redirigimos
      // al usuario a la pantalla de nueva contraseña.
      if (event === 'PASSWORD_RECOVERY') {
        router.replace('/(auth)/reset-password');
      }
    });

    return () => data.subscription.unsubscribe();
  }, []);

  // Al iniciar sesión (o volver a la app) se registra actividad y se lee el estado de la cuenta.
  // Una cuenta desactivada o suspendida no se reactiva por abrir la app.
  const userId = session?.user.id;
  const loadAccount = useCallback(async (uid: string) => {
    if (!supabase) return null;
    const { data } = await supabase.rpc('my_account_status');
    if (!data) return null;
    const next = data as {
      status?: AccountState; reason?: string | null; code?: string | null; can_appeal?: boolean;
      appeal_status?: AccountInfo['appealStatus']; appeal_response?: string | null;
    };
    return {
      uid, state: next.status ?? 'active', reason: next.reason ?? null,
      info: { code: next.code ?? null, canAppeal: Boolean(next.can_appeal), appealStatus: next.appeal_status ?? null, appealResponse: next.appeal_response ?? null },
    };
  }, []);

  useEffect(() => {
    if (!supabase || !userId) return;
    let live = true;
    void (async () => {
      const { error: touchError } = await supabase.rpc('touch_activity');
      if (touchError) return; // migración sin aplicar o sin red: no bloquear a nadie
      const next = await loadAccount(userId);
      if (live && next) setAccount(next);
    })();
    return () => { live = false; };
  }, [userId, loadAccount]);

  const refreshAccount = useCallback(async () => {
    if (!userId) return;
    const next = await loadAccount(userId);
    if (next) setAccount(next);
  }, [userId, loadAccount]);

  const submitAppeal = useCallback(async (message: string): Promise<AuthResult> => {
    if (!supabase) return {};
    const { error } = await supabase.rpc('submit_appeal', { p_message: message });
    if (error) return { error: error.message };
    await refreshAccount();
    return {};
  }, [refreshAccount]);

  const reactivateAccount = useCallback(async (): Promise<AuthResult> => {
    if (!supabase) return {};
    const { error } = await supabase.rpc('reactivate_my_account');
    if (error) return { error: error.message };
    setAccount((current) => (current ? { ...current, state: 'active', reason: null, info: NO_ACCOUNT_INFO } : current));
    void cache.invalidateQueries();
    return {};
  }, [cache]);

  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!supabase) {
      if (email && password.length >= 6) {
        setAccessMode('demo');
        return {};
      }
      return { error: 'Ingresa un correo y una contraseña de al menos 6 caracteres.' };
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? { error: error.message } : {};
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string): Promise<AuthResult> => {
    if (!supabase) {
      setAccessMode('demo');
      return {};
    }
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { display_name: name }, emailRedirectTo: redirectUrl('auth-callback') } });
    return error ? { error: error.message } : data.session ? {} : { needsConfirmation: true };
  }, []);

  // Inicio de sesión con Google (Supabase Auth). Confirma que el correo es real; NO verifica la identidad.
  // Web: redirección normal. Móvil: se abre el navegador del sistema y se lee la sesión del enlace de retorno.
  const signInWithGoogle = useCallback(async (): Promise<AuthResult> => {
    if (!supabase) return { error: 'Iniciar sesión con Google requiere conexión con el servidor.' };
    if (Platform.OS === 'web') {
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectUrl('auth-callback') } });
      return error ? { error: error.message } : {};
    }
    const redirectTo = redirectUrl('auth-callback');
    const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } });
    if (error || !data.url) return { error: error?.message ?? 'No se pudo iniciar con Google.' };
    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success') return {}; // la persona cerró la ventana
    const params = new URLSearchParams(result.url.split('#')[1] ?? result.url.split('?')[1] ?? '');
    const failure = params.get('error_description') ?? params.get('error');
    if (failure) return { error: failure.replace(/\+/g, ' ') };
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    if (!accessToken || !refreshToken) return { error: 'Google no devolvió una sesión válida. Inténtalo otra vez.' };
    const { error: sessionError } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    return sessionError ? { error: sessionError.message } : {};
  }, []);

  // Quien entra con Google crea además una contraseña propia (para poder ingresar también con correo).
  const createPassword = useCallback(async (password: string): Promise<AuthResult> => {
    if (!supabase) return {};
    const { error } = await supabase.auth.updateUser({ password, data: { has_password: true } });
    return error ? { error: error.message } : {};
  }, []);

  const recoverPassword = useCallback(async (email: string): Promise<AuthResult> => {
    if (!supabase) return {};
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl('reset-password') });
    return error ? { error: error.message } : {};
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) { const {error}=await supabase.auth.signOut();if(error)throw error; }
    cache.clear();
    setSession(null);
    setAccessMode('none');
    void AsyncStorage.removeItem(GUEST_KEY).catch(() => {});
  }, [cache]);

  const current = account && account.uid === userId ? account : null;
  const accountState: AccountState = current?.state ?? 'active';
  const accountReason = current?.reason ?? null;
  const accountInfo: AccountInfo = current?.info ?? NO_ACCOUNT_INFO;

  const meta = session?.user;
  const needsPassword = Boolean(meta)
    && !((meta?.app_metadata?.providers as string[] | undefined) ?? []).includes('email')
    && !meta?.user_metadata?.has_password;

  const value = useMemo<AuthContextValue>(() => ({
    session, loading: loading || !guestChecked, isGuest: accessMode === 'guest', isAuthenticated: Boolean(session) || accessMode === 'demo', backendReady: isSupabaseConfigured,
    accountState, accountReason, accountInfo, reactivateAccount, submitAppeal, refreshAccount,
    signIn, signUp, signInWithGoogle, needsPassword, createPassword, recoverPassword, signOut, continueAsGuest,
  }), [createPassword, needsPassword, accessMode, accountInfo, accountReason, accountState, continueAsGuest, guestChecked, loading, reactivateAccount, recoverPassword, refreshAccount, session, signIn, signInWithGoogle, signOut, signUp, submitAppeal]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return value;
}
