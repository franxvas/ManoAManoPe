import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { useAuth } from '@/features/auth/auth-provider';

/** "Continuar con Google" + separador. No se muestra en modo demostración (sin servidor). */
export function GoogleButton({ returnTo, onError }: { returnTo?: string; onError: (message: string) => void }) {
  const { signInWithGoogle, backendReady } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!backendReady) return null;

  const press = async () => {
    setBusy(true);
    onError('');
    const result = await signInWithGoogle();
    setBusy(false);
    if (result.error) return onError(result.error);
    // En web la página se redirige a Google; en móvil la sesión ya quedó guardada.
    if (!result.error) router.replace(returnTo ? (returnTo as '/(tabs)') : '/(tabs)');
  };

  return (
    <View className="mt-4 gap-4">
      <View className="flex-row items-center gap-3">
        <View className="h-px flex-1 bg-line dark:bg-slate-700" />
        <Text className="text-xs text-muted">o</Text>
        <View className="h-px flex-1 bg-line dark:bg-slate-700" />
      </View>
      <PrimaryButton label={busy ? 'Conectando con Google…' : 'Continuar con Google'} variant="outline" loading={busy} onPress={() => void press()} />
      <View className="flex-row items-center justify-center gap-1.5">
        <Ionicons name="information-circle-outline" size={14} color="#64748B" />
        <Text className="flex-1 text-center text-[11px] text-muted">Google confirma tu correo. Para publicar con insignia, verifica tu identidad con DNI.</Text>
      </View>
    </View>
  );
}
