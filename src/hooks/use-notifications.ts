import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/features/auth/auth-provider";
import { isSupabaseConfigured } from "@/lib/supabase";
import {
  fetchNotifications,
  markAllRemoteNotificationsRead,
  markRemoteNotificationRead,
  removeNotificationChannel,
  subscribeToNotifications,
} from "@/services/user-data";
import { useAppStore } from "@/stores/app-store";
import type { AppNotification } from "@/types/domain";
export function useNotifications() {
  const { session } = useAuth();
  const cache = useQueryClient();
  const local = useAppStore((state) => state.notifications);
  const localMarkRead = useAppStore((state) => state.markNotificationRead);
  const localMarkAll = useAppStore((state) => state.markAllNotificationsRead);
  const key = useMemo(
    () => ["notifications", session?.user.id] as const,
    [session?.user.id],
  );
  const remote = useQuery({
    queryKey: key,
    queryFn: fetchNotifications,
    enabled: isSupabaseConfigured && Boolean(session),
    refetchInterval: 30_000,
  });
  const notifications = isSupabaseConfigured ? (remote.data ?? []) : local;
  const lock = useRef(false);
  const [isUpdating, setUpdating] = useState(false);
  useEffect(() => {
    if (!isSupabaseConfigured || !session?.user.id) return;
    const channel = subscribeToNotifications(
      session.user.id,
      () => void cache.invalidateQueries({ queryKey: key }),
    );
    return () => {
      void removeNotificationChannel(channel);
    };
  }, [cache, key, session?.user.id]);
  async function updateRead(id?: string) {
    if (!isSupabaseConfigured) {
      if (id) localMarkRead(id);
      else localMarkAll();
      return;
    }
    if (!session)
      throw new Error("Inicia sesión para consultar tus notificaciones.");
    if (lock.current) return;
    lock.current = true;
    setUpdating(true);
    const unread = new Set<string>();
    try {
      await cache.cancelQueries({ queryKey: key });
      for (const item of cache.getQueryData<AppNotification[]>(key) ?? []) {
        if (!item.read && (!id || item.id === id)) unread.add(item.id);
      }
      cache.setQueryData<AppNotification[]>(key, (current = []) =>
        current.map((item) =>
          unread.has(item.id) ? { ...item, read: true } : item,
        ),
      );
      if (id) await markRemoteNotificationRead(id);
      else await markAllRemoteNotificationsRead();
    } catch (error) {
      cache.setQueryData<AppNotification[]>(key, (current = []) =>
        current.map((item) =>
          unread.has(item.id) ? { ...item, read: false } : item,
        ),
      );
      throw error;
    } finally {
      lock.current = false;
      setUpdating(false);
      void cache.invalidateQueries({ queryKey: key });
    }
  }
  async function refresh() {
    if (isSupabaseConfigured && session) await remote.refetch();
  }
  return {
    notifications,
    markRead: (id: string) => updateRead(id),
    markAllRead: () => updateRead(),
    refresh,
    isUpdating,
    isLoading: remote.isLoading,
    isRefreshing: remote.isRefetching,
    isError: remote.isError,
  };
}
