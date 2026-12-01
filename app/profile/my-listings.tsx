import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import { ScreenHeader } from '@/components/screen-header';
import { useAppTheme } from '@/constants/theme';
import { useProfile } from '@/hooks/use-profile';
import { isSupabaseConfigured } from '@/lib/supabase';
import { deleteRemoteListing, fetchMyListings, updateRemoteListingStatus } from '@/services/listings';
import { useAppStore } from '@/stores/app-store';
import type { ListingStatus } from '@/types/domain';
import { formatMoney, getListingAmount } from '@/utils/format';

const statusLabels: Record<ListingStatus, string> = {
  draft: 'Borrador',
  published: 'Publicada',
  paused: 'Pausada',
  sold: 'Vendida',
  completed: 'Finalizada',
};

export default function MyListingsScreen() {
  const theme = useAppTheme();
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState<string>();
  const localProfileId = useAppStore((state) => state.profile.id);
  const { profile } = useProfile();
  const queryClient = useQueryClient();
  const localListings = useAppStore((state) => state.listings);
  const remote = useQuery({ queryKey: ['my-listings'], queryFn: fetchMyListings, enabled: isSupabaseConfigured });
  const listings = (isSupabaseConfigured ? (remote.data ?? []) : localListings).filter(
    (item) => item.ownerId === (profile?.id ?? localProfileId),
  );
  const updateStatus = useAppStore((state) => state.updateListingStatus);
  const deleteListing = useAppStore((state) => state.deleteListing);
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['my-listings'] }),
      queryClient.invalidateQueries({ queryKey: ['listings'] }),
    ]);
  const runAction = async (id: string, action: () => Promise<void> | void) => {
    setBusyId(id);
    setActionError('');
    try {
      await action();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'No se pudo actualizar la publicación.');
    } finally {
      setBusyId(undefined);
    }
  };
  const changeStatus = (id: string, status: ListingStatus) =>
    runAction(id, async () => {
      if (isSupabaseConfigured) {
        await updateRemoteListingStatus(id, status);
        await refresh();
      } else updateStatus(id, status);
    });
  const removeListing = (id: string) =>
    runAction(id, async () => {
      if (isSupabaseConfigured) {
        await deleteRemoteListing(id);
        await refresh();
      } else deleteListing(id);
    });
  const confirmDelete = (id: string, title: string) =>
    Alert.alert('Eliminar publicación', `¿Seguro que deseas eliminar “${title}”?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => void removeListing(id) },
    ]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.background }}>
      <ScreenHeader title="Mis publicaciones" showBack />
      {Boolean(actionError) && (
        <Pressable
          onPress={() => setActionError('')}
          style={{
            marginHorizontal: 20,
            marginTop: 16,
            borderRadius: 12,
            backgroundColor: theme.isDark ? '#3B141C' : '#FEF2F2',
            padding: 12,
          }}
        >
          <Text style={{ color: theme.red }} className="text-center text-xs">
            {actionError}
          </Text>
        </Pressable>
      )}
      {remote.isLoading && <ActivityIndicator className="mt-8" color={theme.red} />}
      <FlatList
        data={listings}
        keyExtractor={(item) => item.id}
        contentContainerClassName="p-5"
        ListEmptyComponent={
          <EmptyState
            icon="albums-outline"
            title="Aún no has publicado"
            description="Comparte un producto, servicio, promoción o necesidad."
          />
        }
        renderItem={({ item }) => {
          const isPublished = item.status === 'published';
          return (
            <View
              style={{
                marginBottom: 16,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: theme.border,
                backgroundColor: theme.surface,
                padding: 16,
              }}
            >
              <View className="flex-row items-start justify-between">
                <View className="flex-1">
                  <Text style={{ color: theme.navy }} className="font-display text-xl">
                    {item.title}
                  </Text>
                  <Text style={{ color: theme.red }} className="mt-1 font-display text-lg">
                    {formatMoney(getListingAmount(item.price, item.budget))}
                  </Text>
                </View>
                <View
                  style={{
                    borderRadius: 999,
                    backgroundColor: isPublished
                      ? theme.isDark
                        ? '#113226'
                        : '#ECFDF5'
                      : theme.surfaceElevated,
                    paddingHorizontal: 12,
                    paddingVertical: 4,
                  }}
                >
                  <Text
                    style={{
                      color: isPublished ? theme.success : theme.muted,
                    }}
                    className="font-medium text-[10px]"
                  >
                    {statusLabels[item.status]}
                  </Text>
                </View>
              </View>
              <View className="mt-4 flex-row gap-2">
                <Action
                  disabled={busyId === item.id}
                  icon="create-outline"
                  label="Editar"
                  onPress={() => router.push({ pathname: '/publish/[type]', params: { type: item.type, listingId: item.id } })}
                />
                {item.status === 'published' && (
                  <Action
                    disabled={busyId === item.id}
                    icon="pause-outline"
                    label="Pausar"
                    onPress={() => void changeStatus(item.id, 'paused')}
                  />
                )}
                {(item.status === 'paused' || item.status === 'draft') && (
                  <Action
                    disabled={busyId === item.id}
                    icon="play-outline"
                    label="Reactivar"
                    onPress={() => void changeStatus(item.id, 'published')}
                  />
                )}
                {(item.status === 'published' || item.status === 'paused') && (
                  <Action
                    disabled={busyId === item.id}
                    icon="checkmark-outline"
                    label="Finalizar"
                    onPress={() => void changeStatus(item.id, 'completed')}
                  />
                )}
                <Action
                  disabled={busyId === item.id}
                  icon="trash-outline"
                  label="Eliminar"
                  danger
                  onPress={() => confirmDelete(item.id, item.title)}
                />
              </View>
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

function Action({
  icon,
  label,
  danger,
  disabled,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  danger?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useAppTheme();

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={{
        flex: 1,
        alignItems: 'center',
        borderRadius: 12,
        backgroundColor: theme.surfaceElevated,
        paddingVertical: 10,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Ionicons name={icon} size={19} color={danger ? theme.red : theme.navy} />
      <Text
        style={{ color: danger ? theme.red : theme.navy }}
        className="mt-1 font-medium text-[9px]"
      >
        {label}
      </Text>
    </Pressable>
  );
}