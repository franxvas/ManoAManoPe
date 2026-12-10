import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  SectionList,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { EmptyState } from "@/components/empty-state";
import { PrimaryButton } from "@/components/primary-button";
import { ScreenHeader } from "@/components/screen-header";
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useAuth } from "@/features/auth/auth-provider";
import {
  notificationSections,
  type NotificationFilter,
} from "@/features/notifications/model";
import { useNotifications } from "@/hooks/use-notifications";
import { notificationTarget } from "@/services/user-data";
import type { AppNotification } from "@/types/domain";
import { formatRelativeDate } from "@/utils/format";
const icons = {
  message: "chatbubble-outline",
  offer: "pricetag-outline",
  offer_accepted: "checkmark-circle-outline",
  offer_rejected: "close-circle-outline",
  counteroffer: "swap-horizontal-outline",
  review: "star-outline",
  listing: "megaphone-outline",
} as const;
const filters: { value: NotificationFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "unread", label: "No leídas" },
  { value: "offers", label: "Ofertas" },
];
export default function NotificationsScreen() {
  const colors = useThemeColors();
  const { isAuthenticated } = useAuth();
  const {
    notifications,
    markRead,
    markAllRead,
    refresh,
    isLoading,
    isRefreshing,
    isError,
    isUpdating,
  } = useNotifications();
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [actionError, setActionError] = useState("");
  const [opening, setOpening] = useState<string | null>(null);
  const sections = useMemo(
    () => notificationSections(notifications, filter),
    [notifications, filter],
  );
  const unread = notifications.filter((item) => !item.read).length;
  async function open(item: AppNotification) {
    if (opening) return;
    setOpening(item.id);
    setActionError("");
    try {
      if (!item.read) await markRead(item.id);
      const target = await notificationTarget(item.data);
      if (target) router.push(target);
    } catch {
      setActionError(
        "No pudimos abrir el aviso. Revisa tu conexión e inténtalo otra vez.",
      );
    } finally {
      setOpening(null);
    }
  }
  async function markAll() {
    setActionError("");
    try {
      await markAllRead();
    } catch {
      setActionError(
        "No pudimos marcar los avisos como leídos. Inténtalo otra vez.",
      );
    }
  }
  if (!isAuthenticated)
    return (
      <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-canvas dark:bg-slate-900">
        <ScreenHeader title="Notificaciones" showBack />
        <View className="flex-1 justify-center px-6">
          <EmptyState
            icon="notifications-outline"
            title="Inicia sesión para ver tus avisos"
            description="Aquí aparecerán mensajes, ofertas y novedades de tu cuenta."
          />
          <PrimaryButton
            label="Iniciar sesión"
            onPress={() =>
              router.push({
                pathname: "/(auth)/login",
                params: { returnTo: "/notifications" },
              })
            }
          />
        </View>
      </SafeAreaView>
    );
  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      className="flex-1 bg-canvas dark:bg-slate-900"
    >
      <ScreenHeader title="Notificaciones" showBack />
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        contentContainerClassName="w-full max-w-3xl self-center px-5 pb-32"
        stickySectionHeadersEnabled={false}
        refreshing={isRefreshing}
        onRefresh={() => void refresh()}
        ListHeaderComponent={
          <View className="gap-4 pb-2 pt-3">
            <View className="flex-row items-center justify-between">
              <Text
                accessibilityLiveRegion="polite"
                className="font-sans text-sm text-muted dark:text-slate-300"
              >
                {unread
                  ? `${unread} ${unread === 1 ? "aviso sin leer" : "avisos sin leer"}`
                  : "Estás al día"}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Actualizar notificaciones"
                disabled={isRefreshing}
                onPress={() => void refresh()}
                className="h-11 w-11 items-center justify-center rounded-full bg-white dark:bg-slate-800"
              >
                {isRefreshing ? (
                  <ActivityIndicator color={colors.red} />
                ) : (
                  <Ionicons
                    name="refresh-outline"
                    size={22}
                    color={colors.red}
                  />
                )}
              </Pressable>
            </View>
            <View className="flex-row gap-2">
              {filters.map((item) => (
                <Pressable
                  key={item.value}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: filter === item.value }}
                  onPress={() => setFilter(item.value)}
                  className={`min-h-11 flex-1 items-center justify-center rounded-full border ${filter === item.value ? "border-brand bg-brand" : "border-line bg-white dark:border-slate-700 dark:bg-slate-800"}`}
                >
                  <Text
                    className={`font-medium text-sm ${filter === item.value ? "text-white" : "text-ink dark:text-slate-100"}`}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            {unread > 0 && (
              <Pressable
                accessibilityRole="button"
                disabled={isUpdating}
                onPress={() => void markAll()}
                className="min-h-11 self-end justify-center"
              >
                <Text className="font-medium text-sm text-brand dark:text-rose-300">
                  {isUpdating ? "Actualizando…" : "Marcar todas como leídas"}
                </Text>
              </Pressable>
            )}
            {(isError || !!actionError) && (
              <View
                accessibilityRole="alert"
                className="gap-2 rounded-2xl bg-red-50 p-4 dark:bg-slate-800"
              >
                <Text className="font-sans text-sm text-brand dark:text-rose-300">
                  {actionError || "No pudimos actualizar tus notificaciones."}
                </Text>
                {isError && (
                  <PrimaryButton
                    label="Reintentar"
                    variant="outline"
                    onPress={() => void refresh()}
                  />
                )}
              </View>
            )}
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Text className="pb-3 pt-4 font-medium text-sm text-muted dark:text-slate-300">
            {section.title}
          </Text>
        )}
        ListEmptyComponent={
          isLoading ? (
            <ActivityIndicator className="my-12" color={colors.red} />
          ) : !isError ? (
            <EmptyState
              icon={
                filter === "offers"
                  ? "pricetag-outline"
                  : "notifications-off-outline"
              }
              title={
                filter === "unread"
                  ? "No tienes avisos sin leer"
                  : filter === "offers"
                    ? "Todavía no tienes ofertas"
                    : "Todo está tranquilo"
              }
              description={
                filter === "offers"
                  ? "Aquí encontrarás ofertas, contraofertas y sus respuestas."
                  : "Tus novedades aparecerán aquí cuando lleguen."
              }
            />
          ) : undefined
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.read ? "" : "Sin leer. "}${item.title}`}
            disabled={!!opening}
            onPress={() => void open(item)}
            className={`mb-3 flex-row items-start rounded-2xl border p-4 ${item.read ? "border-line bg-white dark:border-slate-700 dark:bg-slate-800" : "border-rose-200 bg-rose-50/70 dark:border-rose-900 dark:bg-slate-800"}`}
          >
            <View className="h-11 w-11 items-center justify-center rounded-xl bg-canvas dark:bg-slate-700">
              {opening === item.id ? (
                <ActivityIndicator color={colors.red} />
              ) : (
                <Ionicons
                  name={icons[item.type]}
                  size={22}
                  color={item.read ? colors.muted : colors.red}
                />
              )}
            </View>
            <View className="ml-3 min-w-0 flex-1">
              <View className="flex-row items-start gap-2">
                <Text className="flex-1 font-medium text-sm text-ink dark:text-slate-100">
                  {item.title}
                </Text>
                {!item.read && (
                  <View
                    accessibilityLabel="Sin leer"
                    className="mt-1.5 h-2 w-2 rounded-full bg-brand"
                  />
                )}
              </View>
              <Text className="mt-1 font-sans text-sm leading-5 text-muted dark:text-slate-300">
                {item.body}
              </Text>
              <Text className="mt-2 font-sans text-[11px] text-muted dark:text-slate-400">
                {Number.isFinite(Date.parse(item.createdAt))
                  ? formatRelativeDate(item.createdAt)
                  : "Fecha no disponible"}
              </Text>
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
