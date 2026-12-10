import { Text, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/screen-header';
import { useAppTheme } from '@/constants/theme';
import { useAppStore } from '@/stores/app-store';

export default function NotificationSettingsScreen() {
  const theme = useAppTheme();
  const preferences = useAppStore((state) => state.notificationPreferences);
  const setPreference = useAppStore((state) => state.setNotificationPreference);

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: theme.background }}>
      <ScreenHeader title="Notificaciones" showBack />
      <View
        style={{
          margin: 20,
          borderRadius: 24,
          backgroundColor: theme.surface,
          borderWidth: theme.isDark ? 1 : 0,
          borderColor: theme.border,
          paddingHorizontal: 20,
        }}
      >
        <Setting
          title="Mensajes"
          description="Nuevos mensajes y conversaciones"
          value={preferences.messages}
          onChange={(value) => setPreference('messages', value)}
          isLast={false}
        />
        <Setting
          title="Ofertas y tratos"
          description="Ofertas, contraofertas y acuerdos"
          value={preferences.offers}
          onChange={(value) => setPreference('offers', value)}
          isLast={false}
        />
        <Setting
          title="Actividad"
          description="Reseñas y novedades de publicaciones"
          value={preferences.activity}
          onChange={(value) => setPreference('activity', value)}
          isLast
        />
      </View>
      <Text style={{ color: theme.muted }} className="px-8 text-center font-sans text-xs leading-5">
        Estas preferencias controlan la bandeja. Las notificaciones push requieren un development build y configuración EAS.
      </Text>
    </SafeAreaView>
  );
}

function Setting({
  title,
  description,
  value,
  onChange,
  isLast,
}: {
  title: string;
  description: string;
  value: boolean;
  onChange: (value: boolean) => void;
  isLast: boolean;
}) {
  const theme = useAppTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderBottomWidth: isLast ? 0 : 1,
        borderBottomColor: theme.border,
        paddingVertical: 20,
      }}
    >
      <View className="flex-1">
        <Text style={{ color: theme.text }} className="font-medium">
          {title}
        </Text>
        <Text style={{ color: theme.muted }} className="mt-1 font-sans text-xs">
          {description}
        </Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: theme.isDark ? '#475569' : '#D1D5DB', true: theme.red }}
      />
    </View>
  );
}