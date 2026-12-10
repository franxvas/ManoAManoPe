import { ShareProfileButton } from "@/components/share-profile-button";
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, Text, View } from 'react-native';

import { fetchMyPublications, type MyPublication } from '@/features/comunidad/actividad';
import { photoUrl } from '@/features/comunidad/api';
import { StatusBadge } from '@/features/comunidad/components';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/primary-button';
import { ReportUserModal } from '@/features/confianza/report';
import { PublicReviews } from '@/features/confianza/reviews';
import { TrustSummary } from '@/features/confianza/summary';
import { Avatar } from '@/components/avatar';
import { EmptyState } from '@/components/empty-state';
import { ListingCard } from '@/components/listing-card';
import { ScreenHeader } from '@/components/screen-header';
import { StarRating } from '@/components/star-rating';
import { VerificationLabels } from '@/components/verification-labels';
import { VerifiedBadge } from '@/components/verified-badge';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { demoListings, demoProfile } from '@/constants/demo';
import { useAuth } from '@/features/auth/auth-provider';
import { useProtectedAction } from '@/hooks/use-protected-action';
import { isSupabaseConfigured } from '@/lib/supabase';
import { fetchListingsByOwner } from '@/services/listings';
import { fetchPublicProfile } from '@/services/profile';

function communityRoute(item: MyPublication): Href {
  if (item.kind === 'donation') return { pathname: '/comunidad/donaciones/[id]', params: { id: item.id } };
  if (item.kind === 'adoption') return { pathname: '/comunidad/adopciones/[id]', params: { id: item.id } };
  return { pathname: '/comunidad/eventos/[id]', params: { id: item.id } };
}

function Stat({ value, label, last = false }: { value: string; label: string; last?: boolean }) {
  return (
    <View className={`flex-1 items-center ${last ? '' : 'border-r border-line dark:border-slate-700'}`}>
      <Text className="font-display text-xl text-navy dark:text-slate-100">{value}</Text>
      <Text className="mt-0.5 text-[11px] text-muted dark:text-slate-400">{label}</Text>
    </View>
  );
}

export default function PublicProfileScreen() {
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const protect = useProtectedAction();
  const [reportVisible, setReportVisible] = useState(false);
  const remoteProfile = useQuery({ queryKey: ['public-profile', id], queryFn: () => fetchPublicProfile(id), enabled: isSupabaseConfigured && Boolean(id) });
  const remoteListings = useQuery({ queryKey: ['public-profile-listings', id], queryFn: () => fetchListingsByOwner(id), enabled: isSupabaseConfigured && Boolean(id) });
  const community = useQuery({ queryKey: ['public-profile-community', id], queryFn: () => fetchMyPublications(id), enabled: isSupabaseConfigured && Boolean(id) });
  const profile = isSupabaseConfigured ? remoteProfile.data : (demoProfile.id === id ? demoProfile : null);
  const listings = isSupabaseConfigured ? (remoteListings.data ?? []) : demoListings.filter((item) => item.ownerId === id && item.status === 'published');

  if (remoteProfile.isLoading || remoteListings.isLoading) return <SafeAreaView className="flex-1 items-center justify-center bg-canvas dark:bg-slate-900"><ActivityIndicator color={colors.red} /><Text className="mt-3 text-muted dark:text-slate-400">Cargando perfil…</Text></SafeAreaView>;
  if (!profile || remoteProfile.isError) return <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-canvas dark:bg-slate-900"><ScreenHeader title="Perfil" showBack /><EmptyState icon="person-circle-outline" title="Perfil no disponible" description="No pudimos encontrar este perfil." /></SafeAreaView>;

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-canvas dark:bg-slate-900">
      <ScreenHeader title="Perfil profesional" showBack />
      <FlatList
        data={listings}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperClassName="gap-3"
        contentContainerClassName="pb-10"
        ListHeaderComponent={<>
          <View className="h-36 bg-navy dark:bg-slate-700">{Boolean(profile.coverUrl) && <Image source={{ uri: profile.coverUrl }} className="h-full w-full opacity-75" contentFit="cover" />}</View>
          <View className="border-b border-line bg-white px-5 pb-6 dark:bg-slate-800 dark:border-slate-700">
            <View className="-mt-11 self-start rounded-full border-4 border-white dark:border-slate-900"><Avatar uri={profile.avatarUrl} name={profile.displayName} size={88} /></View>
            <View className="mt-3 flex-row items-center"><Text className="font-display text-2xl text-navy dark:text-slate-100">{profile.displayName}</Text>{profile.verified && <VerifiedBadge size={22} />}</View>
            <VerificationLabels professional={profile.professionalVerified} business={profile.businessVerified} />
            {Boolean(profile.username) && <Text className="mt-0.5 text-xs text-muted dark:text-slate-400">@{profile.username}</Text>}
            {Boolean(profile.profession) && <Text className="mt-1 font-medium text-sm text-brand dark:text-rose-400">{profile.profession}</Text>}
            {Boolean(profile.city) && (
              <View className="mt-1.5 flex-row items-center">
                <Ionicons name="location-outline" size={14} color={colors.muted} />
                <Text className="ml-1 text-xs text-muted dark:text-slate-400">{[profile.city, profile.region].filter(Boolean).join(', ')}</Text>
              </View>
            )}
            {!!profile.bio && <Text className="mt-3 leading-5 text-ink dark:text-slate-200">{profile.bio}</Text>}
            <View className="mt-4 flex-row rounded-2xl border border-line bg-canvas py-3 dark:border-slate-700 dark:bg-slate-800">
              <View className="flex-1 items-center border-r border-line dark:border-slate-700">
                <Text className="font-display text-lg text-navy dark:text-slate-100">
                  {profile.ratingCount ? profile.ratingAverage.toFixed(1) : '—'}
                </Text>
                <View className="mt-1">
                  <StarRating rating={profile.ratingAverage} size={16} single />
                </View>
                <Text className="mt-1 text-[11px] text-muted dark:text-slate-400">Valoración</Text>
              </View>
              <Stat value={String(profile.ratingCount)} label="Reseñas" />
              <Stat value={String(listings.length + (community.data?.length ?? 0))} label="Publicaciones" last />
            </View>
            <TrustSummary ownerId={id}/>
          </View>
          <View className="px-5 pt-4"><PrimaryButton label="Ver portafolio de trabajos" onPress={()=>router.push({pathname:"/portafolio",params:{ownerId:id}})}/></View>
          <View className="px-5"><View className="my-3"><ShareProfileButton id={profile.id} name={profile.displayName} /></View><PublicReviews ownerId={id}/>
            {isSupabaseConfigured && session?.user.id !== id && (
              <Pressable accessibilityRole="button" onPress={() => protect(() => setReportVisible(true), `/profile/${id}`)} className="mt-3 flex-row items-center self-start py-1">
                <Ionicons name="flag-outline" size={15} color={colors.muted} /><Text className="ml-1 font-sans text-xs text-muted dark:text-slate-400">Denunciar a esta persona</Text>
              </Pressable>
            )}
          </View>
          <ReportUserModal userId={id} visible={reportVisible} onClose={() => setReportVisible(false)} />
          {(community.data?.length ?? 0) > 0 && (
            <>
              <Text className="px-5 pb-3 pt-6 font-display text-2xl text-navy dark:text-slate-100">En Comunidad</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-3 px-5">
                {community.data!.map((item) => (
                  <Pressable key={item.id} accessibilityRole="button" onPress={() => router.push(communityRoute(item))} className="w-44 overflow-hidden rounded-2xl bg-white dark:bg-slate-800">
                    {item.photo ? <Image source={{ uri: photoUrl(item.photo) }} style={{ width: '100%', height: 100 }} contentFit="cover" /> : <View className="h-[100px] items-center justify-center bg-red-50 dark:bg-rose-950"><Ionicons name="people-outline" size={28} color={colors.red} /></View>}
                    <View className="p-3">
                      <Text numberOfLines={1} className="font-medium text-ink dark:text-slate-200">{item.title}</Text>
                      <View className="mt-1.5"><StatusBadge {...item.badge} /></View>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            </>
          )}
          <Text className="px-5 pb-3 pt-6 font-display text-2xl text-navy dark:text-slate-100">Publicaciones</Text>
        </>}
        renderItem={({ item, index }) => <View className={`${index % 2 === 0 ? 'ml-5' : 'mr-5'} flex-1`}><ListingCard listing={item} /></View>}
        ListEmptyComponent={<EmptyState icon="albums-outline" title="Sin publicaciones activas" description="Este perfil no tiene publicaciones disponibles ahora." />}
      />
    </SafeAreaView>
  );
}
