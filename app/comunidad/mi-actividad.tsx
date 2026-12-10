import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenHeader } from '@/components/screen-header';
import { useAppTheme } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-provider';
import { fetchMyPublications, fetchMyRegistrations, type MyPublication } from '@/features/comunidad/actividad';
import { photoUrl } from '@/features/comunidad/api';
import { StatusBadge } from '@/features/comunidad/components';
import { EventCard } from '@/features/comunidad/eventos/components';
import { fetchMyRequests, requestStatusLabels } from '@/features/comunidad/solicitudes';
import { getSectionAccentColor, sections } from '@/features/comunidad/theme';
import { formatRelativeDate } from '@/utils/format';

type Tab = 'solicitudes' | 'inscripciones' | 'publicaciones';
const tabs: { value: Tab; label: string }[] = [
  { value: 'solicitudes', label: 'Solicitudes' },
  { value: 'inscripciones', label: 'Inscripciones' },
  { value: 'publicaciones', label: 'Publicaciones' },
];

const kindSection = {
  donation: { key: 'donaciones' as const, section: sections.donaciones },
  adoption: { key: 'adopciones' as const, section: sections.adopciones },
  event: { key: 'eventos' as const, section: sections.eventos },
  workshop: { key: 'talleres' as const, section: sections.talleres },
};

function openItem(kind: keyof typeof kindSection, id: string) {
  if (kind === 'donation') router.push({ pathname: '/comunidad/donaciones/[id]', params: { id } });
  else if (kind === 'adoption') router.push({ pathname: '/comunidad/adopciones/[id]', params: { id } });
  else router.push({ pathname: '/comunidad/eventos/[id]', params: { id } });
}

export default function MyActivityScreen() {
  const theme = useAppTheme();
  const params = useLocalSearchParams<{ tab?: Tab }>();
  const [tab, setTab] = useState<Tab>(params.tab ?? 'solicitudes');
  const { session } = useAuth();
  const userId = session?.user.id;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: theme.background }}>
      <ScreenHeader title="Mi actividad" showBack />
      {!userId ? (
        <View className="flex-1 justify-center px-6">
          <EmptyState icon="lock-closed-outline" title="Inicia sesión" description="Aquí verás lo que pediste, tus inscripciones y lo que publicaste en Comunidad." />
          <PrimaryButton label="Iniciar sesión" onPress={() => router.push({ pathname: '/(auth)/login', params: { returnTo: '/comunidad/mi-actividad' } })} />
        </View>
      ) : (
        <>
          <View
            style={{
              marginHorizontal: 20,
              marginTop: 12,
              flexDirection: 'row',
              borderRadius: 16,
              backgroundColor: theme.surface,
              borderWidth: theme.isDark ? 1 : 0,
              borderColor: theme.border,
              padding: 4,
            }}
          >
            {tabs.map((item) => {
              const selected = tab === item.value;
              return (
                <Pressable
                  key={item.value}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => setTab(item.value)}
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    borderRadius: 12,
                    paddingVertical: 10,
                    backgroundColor: selected ? theme.navy : 'transparent',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '500',
                      color: selected ? (theme.isDark ? '#0F172A' : '#FFFFFF') : theme.muted,
                    }}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {tab === 'solicitudes' && <RequestsTab userId={userId} />}
          {tab === 'inscripciones' && <RegistrationsTab userId={userId} />}
          {tab === 'publicaciones' && <PublicationsTab userId={userId} />}
        </>
      )}
    </SafeAreaView>
  );
}

function RequestsTab({ userId }: { userId: string }) {
  const theme = useAppTheme();
  const query = useQuery({ queryKey: ['my-community-requests', userId], queryFn: () => fetchMyRequests(userId), staleTime: 0 });
  if (query.isLoading) return <ActivityIndicator className="mt-10" color={theme.red} />;
  if (query.isError) return <EmptyState icon="cloud-offline-outline" title="No pudimos cargar tus solicitudes" description={query.error.message} />;
  return (
    <FlatList
      data={query.data}
      keyExtractor={(item) => item.id}
      contentContainerClassName="gap-3 p-5 pb-12"
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      ListEmptyComponent={<EmptyState icon="file-tray-outline" title="Aún no enviaste solicitudes" description="Cuando pidas una donación o quieras adoptar, aparecerá aquí." />}
      renderItem={({ item }) => {
        const meta = kindSection[item.kind];
        const accentColor = getSectionAccentColor(meta.key, theme.isDark);
        return (
          <Pressable
            accessibilityRole="button"
            onPress={() => openItem(item.kind, item.targetId)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              borderRadius: 16,
              backgroundColor: theme.surface,
              borderWidth: theme.isDark ? 1 : 0,
              borderColor: theme.border,
              padding: 16,
            }}
          >
            <View
              style={{
                height: 44,
                width: 44,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 12,
                backgroundColor: theme.isDark ? meta.section.softDarkBg : '#F8FAFC',
              }}
              className={theme.isDark ? undefined : meta.section.soft}
            >
              <Ionicons name={meta.section.icon} size={22} color={accentColor} />
            </View>
            <View className="ml-3 flex-1">
              <Text style={{ color: theme.text }} className="font-medium">
                {item.title}
              </Text>
              <Text style={{ color: theme.muted }} className="mb-2 mt-0.5 font-sans text-xs">
                {item.kind === 'donation' ? 'Donación' : 'Adopción'} · {formatRelativeDate(item.created_at)}
              </Text>
              <StatusBadge
                label={requestStatusLabels[item.status]}
                tone={['selected', 'accepted'].includes(item.status) ? 'amber' : ['delivered', 'completed'].includes(item.status) ? 'green' : ['pending', 'evaluating'].includes(item.status) ? 'navy' : 'gray'}
              />
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.muted} />
          </Pressable>
        );
      }}
    />
  );
}

function RegistrationsTab({ userId }: { userId: string }) {
  const theme = useAppTheme();
  const query = useQuery({ queryKey: ['my-registrations', userId], queryFn: () => fetchMyRegistrations(userId), staleTime: 0 });
  if (query.isLoading) return <ActivityIndicator className="mt-10" color={theme.red} />;
  if (query.isError) return <EmptyState icon="cloud-offline-outline" title="No pudimos cargar tus inscripciones" description={query.error.message} />;
  return (
    <FlatList
      data={query.data}
      keyExtractor={(item) => item.id}
      contentContainerClassName="gap-3 p-5 pb-12"
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      ListEmptyComponent={<EmptyState icon="calendar-clear-outline" title="No tienes inscripciones" description="Inscríbete en un evento o taller y lo verás aquí." />}
      renderItem={({ item }) => <EventCard event={item} showDate onPress={() => openItem(item.kind, item.id)} />}
    />
  );
}

function PublicationsTab({ userId }: { userId: string }) {
  const theme = useAppTheme();
  const query = useQuery({ queryKey: ['my-publications', userId], queryFn: () => fetchMyPublications(userId), staleTime: 0 });
  if (query.isLoading) return <ActivityIndicator className="mt-10" color={theme.red} />;
  if (query.isError) return <EmptyState icon="cloud-offline-outline" title="No pudimos cargar tus publicaciones" description={query.error.message} />;
  return (
    <FlatList
      data={query.data}
      keyExtractor={(item) => item.id}
      contentContainerClassName="gap-3 p-5 pb-12"
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      ListEmptyComponent={<EmptyState icon="megaphone-outline" title="Aún no publicaste nada" description="Dona algo, da en adopción u organiza un evento desde Comunidad." />}
      renderItem={({ item }) => <PublicationRow item={item} />}
    />
  );
}

function PublicationRow({ item }: { item: MyPublication }) {
  const theme = useAppTheme();
  const meta = kindSection[item.kind];
  const accentColor = getSectionAccentColor(meta.key, theme.isDark);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => openItem(item.kind, item.id)}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 16,
        backgroundColor: theme.surface,
        borderWidth: theme.isDark ? 1 : 0,
        borderColor: theme.border,
        padding: 12,
      }}
    >
      {item.photo ? (
        <Image source={{ uri: photoUrl(item.photo) }} style={{ width: 64, height: 64, borderRadius: 14 }} contentFit="cover" />
      ) : (
        <View
          style={{
            height: 64,
            width: 64,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 16,
            backgroundColor: theme.isDark ? meta.section.softDarkBg : '#F8FAFC',
          }}
          className={theme.isDark ? undefined : meta.section.soft}
        >
          <Ionicons name={meta.section.icon} size={26} color={accentColor} />
        </View>
      )}
      <View className="ml-3 flex-1">
        <Text style={{ color: accentColor }} className="font-medium text-[11px] uppercase">
          {meta.section.title}
        </Text>
        <Text numberOfLines={1} style={{ color: theme.text }} className="mt-0.5 font-medium">
          {item.title}
        </Text>
        <View className="mt-1.5">
          <StatusBadge {...item.badge} />
        </View>
        <Text
          style={{
            color: item.pending ? theme.red : theme.muted,
            fontWeight: item.pending ? '500' : '400',
          }}
          className="mt-1 text-xs"
        >
          {item.detail}
        </Text>
      </View>
      {item.pending > 0 && (
        <View
          style={{ backgroundColor: theme.red }}
          className="ml-2 h-6 min-w-6 items-center justify-center rounded-full px-1.5"
        >
          <Text style={{ color: '#FFFFFF' }} className="font-medium text-[11px]">
            {item.pending}
          </Text>
        </View>
      )}
    </Pressable>
  );
}