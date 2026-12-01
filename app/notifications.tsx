import { Ionicons } from '@expo/vector-icons';
import { FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import { ScreenHeader } from '@/components/screen-header';
import { colors } from '@/constants/theme';
import { useNotifications } from '@/hooks/use-notifications';
import { formatRelativeDate } from '@/utils/format';
import { PrimaryButton } from '@/components/primary-button';
import { useAuth } from '@/features/auth/auth-provider';
import { router } from 'expo-router';
import { notificationTarget } from '@/services/user-data';
import type { AppNotification } from '@/types/domain';

const icons = { message: 'chatbubble-outline', offer: 'pricetag-outline', offer_accepted: 'checkmark-circle-outline', offer_rejected: 'close-circle-outline', counteroffer: 'swap-horizontal-outline', review: 'star-outline', listing: 'megaphone-outline' } as const;

export default function NotificationsScreen() {
  const { isAuthenticated } = useAuth();
  const { notifications, markRead, markAllRead } = useNotifications();
  // Al tocarla se marca como leída y lleva al chat, donación, adopción o perfil.
  const open = async (item: AppNotification) => {
    if (!item.read) void markRead(item.id);
    const target = await notificationTarget(item.data);
    if (target) router.push(target);
  };
  if (!isAuthenticated) return <SafeAreaView edges={['top']} className="flex-1 bg-canvas"><ScreenHeader title="Notificaciones" showBack /><View className="flex-1 justify-center px-6"><EmptyState icon="notifications-outline" title="Inicia sesión para ver tus avisos" description="Aquí aparecerán mensajes, ofertas y novedades de tu cuenta." /><PrimaryButton label="Iniciar sesión" onPress={() => router.push({ pathname: '/(auth)/login', params: { returnTo: '/notifications' } })} /></View></SafeAreaView>;
  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-canvas dark:bg-slate-900">
      <ScreenHeader title="Notificaciones" showBack />
      {notifications.some((item) => !item.read) && <Pressable onPress={() => void markAllRead()} className="self-end px-5 py-3"><Text className="font-medium text-sm text-brand">Marcar todas como leídas</Text></Pressable>}
      <FlatList data={notifications} keyExtractor={(item) => item.id} contentContainerClassName="px-5 pb-8 pt-2" ListEmptyComponent={<EmptyState icon="notifications-off-outline" title="Todo está tranquilo" description="Tus mensajes, ofertas y reseñas aparecerán aquí." />} renderItem={({ item }) => (
        <Pressable onPress={() => void open(item)} className={`mb-3 flex-row items-start rounded-2xl border p-4 ${item.read ? 'border-line bg-white dark:border-slate-700 dark:bg-slate-800' : 'border-rose-200 bg-rose-50/70 dark:border-rose-900 dark:bg-slate-800'}`}>
          <View className={`h-11 w-11 items-center justify-center rounded-xl ${item.read ? 'bg-canvas dark:bg-slate-700' : 'bg-white dark:bg-slate-700'}`}><Ionicons name={icons[item.type]} size={22} color={item.read ? colors.navy : colors.red} /></View>
          <View className="ml-3 flex-1">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="flex-1 font-medium text-sm text-ink dark:text-slate-100" numberOfLines={1}>{item.title}</Text>
              {!item.read && <View className="rounded-full bg-brand px-2 py-0.5"><Text className="font-medium text-[10px] text-white">Nuevo</Text></View>}
            </View>
            <Text className="mt-1 font-sans text-sm leading-5 text-muted dark:text-slate-300">{item.body}</Text>
            <Text className="mt-2 font-sans text-[11px] text-muted dark:text-slate-400">{formatRelativeDate(item.createdAt)}</Text>
          </View>
        </Pressable>
      )} />
    </SafeAreaView>
  );
}
