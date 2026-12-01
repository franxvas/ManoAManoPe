import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/screen-header';
import { useAppTheme } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-provider';

export default function AccountScreen() {
  const theme = useAppTheme();
  const { session, backendReady } = useAuth();

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.background }}>
      <ScreenHeader title="Cuenta y seguridad" showBack />
      <View
        style={{
          margin: 20,
          borderRadius: 24,
          backgroundColor: theme.surface,
          borderWidth: theme.isDark ? 1 : 0,
          borderColor: theme.border,
          padding: 20,
        }}
      >
        <Text style={{ color: theme.muted }} className="font-medium text-xs uppercase tracking-wide">
          Correo de acceso
        </Text>
        <Text style={{ color: theme.text }} className="mt-2 font-sans text-base">
          {session?.user.email ?? 'demo@manoamano.pe'}
        </Text>
        <Pressable
          onPress={() => router.push('/(auth)/forgot-password')}
          style={{
            marginTop: 20,
            flexDirection: 'row',
            alignItems: 'center',
            borderTopWidth: 1,
            borderTopColor: theme.border,
            paddingVertical: 16,
          }}
        >
          <Ionicons name="key-outline" size={22} color={theme.navy} />
          <View className="ml-3 flex-1">
            <Text style={{ color: theme.text }} className="font-medium">
              Cambiar contraseña
            </Text>
            <Text style={{ color: theme.muted }} className="mt-1 text-xs">
              Recibe un enlace seguro por correo
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.muted} />
        </Pressable>
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: theme.border,
            paddingVertical: 16,
          }}
        >
          <Text style={{ color: theme.text }} className="font-medium">
            Sesión protegida
          </Text>
          <Text style={{ color: theme.muted }} className="mt-1 font-sans text-xs leading-5">
            {backendReady
              ? 'La sesión se almacena cifrada mediante Secure Store.'
              : 'El modo demo no almacena credenciales reales.'}
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}