import { Ionicons } from '@expo/vector-icons';
import { useState, type PropsWithChildren } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/primary-button';
import { useAuth } from '@/features/auth/auth-provider';
import { useThemeColors } from '@/hooks/use-theme-colors';

const MIN_APPEAL = 20;

/**
 * Pantalla completa para cuentas que no están activas.
 * - Desactivada (3 meses sin actividad): la persona la reactiva con un botón.
 * - Suspendida: puede apelar, salvo que la suspensión sea por fraude (definitiva).
 */
export function AccountGate({ children }: PropsWithChildren) {
  const colors = useThemeColors();
  const { session, needsPassword, createPassword, accountState, accountReason, accountInfo, reactivateAccount, submitAppeal, refreshAccount, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [appeal, setAppeal] = useState('');

  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');

  const run = async (action: () => Promise<{ error?: string }>) => {
    setBusy(true);
    setError('');
    const result = await action();
    if (result.error) setError(result.error);
    setBusy(false);
    return !result.error;
  };

  if (session && needsPassword && accountState === 'active') {
    const tooShort = password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password);
    const mismatch = password !== password2;
    return (
      <SafeAreaView className="flex-1 bg-canvas dark:bg-slate-900">
        <ScrollView contentContainerClassName="flex-grow justify-center gap-4 p-6" keyboardShouldPersistTaps="handled">
          <View className="h-16 w-16 items-center justify-center self-center rounded-full bg-white dark:bg-slate-800">
            <Ionicons name="key" size={30} color="#1877F2" />
          </View>
          <Text className="text-center font-display text-2xl text-navy">Crea tu contraseña</Text>
          <Text className="text-center leading-6 text-ink">
            Entraste con Google. Crea una contraseña para poder ingresar también con tu correo. La insignia de verificado se obtiene después, con tu DNI.
          </Text>
          <TextInput value={password} onChangeText={(t) => { setPassword(t); if (error) setError(''); }} secureTextEntry autoCapitalize="none"
            placeholder="Mínimo 8 caracteres, con letras y números" placeholderTextColor={colors.muted} accessibilityLabel="Contraseña nueva"
            className="rounded-xl border border-line bg-white px-4 py-3 text-base text-ink dark:border-slate-700 dark:bg-slate-800" />
          <TextInput value={password2} onChangeText={(t) => { setPassword2(t); if (error) setError(''); }} secureTextEntry autoCapitalize="none"
            placeholder="Repite la contraseña" placeholderTextColor={colors.muted} accessibilityLabel="Repetir contraseña"
            className="rounded-xl border border-line bg-white px-4 py-3 text-base text-ink dark:border-slate-700 dark:bg-slate-800" />
          {Boolean(password2) && mismatch && <Text className="text-xs text-brand">Las contraseñas no coinciden.</Text>}
          {Boolean(error) && <Text accessibilityRole="alert" className="text-center text-sm text-brand">{error}</Text>}
          <PrimaryButton label="Guardar contraseña" loading={busy} disabled={busy || tooShort || mismatch}
            onPress={() => void run(() => createPassword(password)).then((ok) => { if (ok) { setPassword(''); setPassword2(''); } })} />
          <PrimaryButton label="Cerrar sesión" variant="outline" disabled={busy} onPress={() => void signOut()} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!session || accountState === 'active') return <>{children}</>;

  const suspended = accountState === 'suspended';
  const fraud = accountInfo.code === 'fraude';
  const preventive = accountInfo.code === 'denuncias';
  const pending = accountInfo.appealStatus === 'pending';

  return (
    <SafeAreaView className="flex-1 bg-canvas dark:bg-slate-900">
      <ScrollView contentContainerClassName="flex-grow justify-center gap-5 p-6" keyboardShouldPersistTaps="handled">
        <View className="h-16 w-16 items-center justify-center self-center rounded-full bg-white dark:bg-slate-800">
          <Ionicons name={suspended ? 'lock-closed' : 'moon'} size={30} color={suspended ? '#E11D48' : '#1877F2'} />
        </View>
        <Text className="text-center font-display text-2xl text-navy">
          {suspended ? 'Tu cuenta está suspendida' : 'Tu cuenta está desactivada'}
        </Text>
        <Text className="text-center leading-6 text-ink">
          {suspended
            ? (preventive
              ? 'Recibiste varias denuncias de personas verificadas, así que suspendimos tu cuenta de forma preventiva mientras un administrador las revisa. Mientras tanto no puedes publicar ni escribir. Si crees que es un error, puedes apelar.'
              : 'Un administrador suspendió tu cuenta por incumplir las normas de la comunidad. Mientras tanto no puedes publicar ni escribir.')
            : 'Pasaron 3 meses sin que usaras la app, así que desactivamos tu cuenta por seguridad. Tus datos y publicaciones siguen guardados.'}
        </Text>
        {suspended && Boolean(accountReason) && (
          <Text className="rounded-2xl bg-white p-4 text-center text-sm text-ink dark:bg-slate-800">Motivo: {accountReason}</Text>
        )}

        {suspended && fraud && (
          <Text className="rounded-2xl bg-white p-4 text-center text-sm leading-5 text-ink dark:bg-slate-800">
            Esta suspensión es por fraude y es definitiva: no se puede apelar desde la app.
          </Text>
        )}

        {suspended && !fraud && pending && (
          <Text className="rounded-2xl bg-white p-4 text-center text-sm leading-5 text-ink dark:bg-slate-800">
            Recibimos tu apelación y la estamos revisando. Te avisaremos cuando tengamos una respuesta.
          </Text>
        )}

        {suspended && !fraud && accountInfo.appealStatus === 'rejected' && Boolean(accountInfo.appealResponse) && (
          <Text className="rounded-2xl bg-white p-4 text-center text-sm leading-5 text-ink dark:bg-slate-800">
            Respuesta a tu apelación: {accountInfo.appealResponse}
          </Text>
        )}

        {suspended && accountInfo.canAppeal && (
          <View className="gap-2">
            <Text className="font-medium text-sm text-navy">Apelar la suspensión</Text>
            <TextInput
              value={appeal}
              onChangeText={(t) => { setAppeal(t); if (error) setError(''); }}
              multiline
              maxLength={1000}
              placeholder="Cuéntanos qué pasó y por qué crees que fue un error"
              placeholderTextColor={colors.muted}
              className="min-h-28 rounded-xl border border-line bg-white px-4 py-3 text-base text-ink dark:border-slate-700 dark:bg-slate-800"
            />
            <Text className="text-[11px] text-muted">{appeal.trim().length}/{MIN_APPEAL} caracteres como mínimo. Puedes apelar hasta 2 veces por suspensión.</Text>
            <PrimaryButton
              label="Enviar apelación"
              loading={busy}
              disabled={busy || appeal.trim().length < MIN_APPEAL}
              onPress={() => void run(() => submitAppeal(appeal.trim())).then((ok) => { if (ok) setAppeal(''); })}
            />
          </View>
        )}

        {Boolean(error) && <Text accessibilityRole="alert" className="text-center text-sm text-brand">{error}</Text>}
        {!suspended && <PrimaryButton label="Reactivar mi cuenta" loading={busy} onPress={() => void run(reactivateAccount)} />}
        {suspended && pending && <PrimaryButton label="Ver si ya respondieron" variant="outline" disabled={busy} onPress={() => void run(async () => { await refreshAccount(); return {}; })} />}
        <PrimaryButton label="Cerrar sesión" variant="outline" disabled={busy} onPress={() => void signOut()} />
      </ScrollView>
    </SafeAreaView>
  );
}
