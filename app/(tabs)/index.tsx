import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, Text, View, Image, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { LoadingState, OfflineNotice } from '@/components/feedback-state';
import { EmptyState } from '@/components/empty-state';
import { ListingCard } from '@/components/listing-card';
import { ScreenHeader } from '@/components/screen-header';
import { SearchBar } from '@/components/search-bar';
import { VerifiedBadge } from '@/components/verified-badge';
import { listingColors } from '@/constants/theme';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useDeviceLocation } from '@/features/location/location-provider';
import { useListings } from '@/hooks/use-listings';
import { useNearbyListings } from '@/hooks/use-nearby-listings';
import { isSupabaseConfigured } from '@/lib/supabase';
import { searchProfiles } from '@/services/profile';
import type { Listing, ListingType } from '@/types/domain';
import { useRentals, rentalPrice } from '@/features/recursos/rentals';
import { photoUrl } from '@/features/comunidad/api';
import { useAuth } from '@/features/auth/auth-provider';
import { coincide, interesesDe } from '@/features/preferencias/intereses';

const categories: { type?: ListingType | 'alquiler'; label: string }[] = [
  { label: 'Todo' },
  { type: 'product', label: 'Productos' },
  { type: 'service', label: 'Servicios' },
  { type: 'promotion', label: 'Promociones' },
  { type: 'need', label: 'Necesidades' },
  { type: 'alquiler', label: 'Alquileres' },
];

export default function HomeScreen() {
  const colors = useThemeColors();
  const isDark = useColorScheme() === "dark";
  const [query, setQuery] = useState('');
  const [type, setType] = useState<ListingType | 'alquiler' | undefined>(undefined);
  const rentals = useRentals();
  const alquileresList = rentals.data?.posts ?? [];
  const rentalOwners = rentals.data?.people ?? {};

  const { listings, isLoading, isError, refresh, cached } = useListings(query, type === 'alquiler' ? undefined : type);
  const { coordinates, isLocating, error: locationError, requestLocation, canAskAgain, openLocationSettings } = useDeviceLocation();
  const nearby = useNearbyListings(coordinates, 15, type === 'alquiler' ? undefined : type);
  const browsing = !query.trim() && !type;
  const trimmedQuery = query.trim();
  const profileResults = useQuery({
    queryKey: ['search-profiles', trimmedQuery],
    queryFn: () => searchProfiles(trimmedQuery),
    enabled: isSupabaseConfigured && trimmedQuery.length >= 2,
  });

  const { session } = useAuth();
  const misIntereses = interesesDe(session);
  const promotions = listings.filter((item) => item.type === 'promotion' && (!item.validUntil || item.validUntil >= new Date().toLocaleDateString('sv-SE')));
  // Con intereses guardados, se muestran las promociones que coinciden; si ninguna coincide, todas.
  const paraTi = promotions.filter((item) => coincide(item, misIntereses));
  const promosInicio = paraTi.length ? paraTi : promotions;
  const discoveries = listings.filter((item) => item.type === 'product');
  const needs = listings.filter((item) => item.type === 'need');
  const services = listings.filter((item) => item.type === 'service');
  const shownIds = new Set([
    ...discoveries.slice(0, 8).map((i) => i.id),
    ...promosInicio.slice(0, 8).map((i) => i.id),
    ...needs.slice(0, 8).map((i) => i.id),
    ...services.slice(0, 8).map((i) => i.id),
  ]);
  const remainingListings = listings.filter((item) => !shownIds.has(item.id));

  // Filtrar alquileres si el tipo seleccionado es 'alquiler'
  const filteredAlquileres = alquileresList.filter(item =>
    !query.trim() || `${item.title} ${rentalOwners[item.owner_id]?.display_name ?? ''} ${item.description}`.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-canvas dark:bg-slate-900">
      <ScreenHeader hideSearch />
      <View className="border-b border-rose-700 bg-brand px-4 pb-4 pt-3">
        <Text className="mb-2.5 font-display text-lg text-white">
          Encuentra, ofrece y haz tu trato cerca de ti
        </Text>
        <SearchBar value={query} onChangeText={setQuery} placeholder="¿Qué estás buscando?" />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="pb-36" refreshControl={<RefreshControl refreshing={isLoading} onRefresh={() => { void refresh(); }} tintColor={colors.red} />}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-4 py-3">
          {categories.map((item) => {
            const isSelected = type === item.type;
            const activeBg = item.type === 'alquiler' ? colors.red : (item.type ? listingColors[item.type]?.foreground : colors.red);

            return (
              <Pressable
                key={item.label}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() => setType(item.type)}
                style={{
                  backgroundColor: isSelected ? activeBg : (isDark ? "#1E293B" : colors.white),
                  borderColor: isSelected ? activeBg : (isDark ? "#475569" : colors.border)
                }}
                className="min-h-11 justify-center rounded-full border px-4"
              >
                <Text style={{ color: isSelected ? "#FFFFFF" : (isDark ? "#F1F5F9" : colors.text) }} className="font-medium text-xs">{item.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* RESULTADOS DE PERFILES AL BUSCAR */}
        {trimmedQuery.length >= 2 && (profileResults.data?.length ?? 0) > 0 && (
          <View className="mb-5">
            <View className="mb-2 flex-row items-center gap-2 px-4">
              <View className="h-5 w-1 rounded-full bg-navy" />
              <Text className="font-display text-xl text-ink dark:text-slate-100">Personas</Text>
            </View>
            <FlatList
              horizontal
              data={profileResults.data}
              keyExtractor={(item) => item.id}
              showsHorizontalScrollIndicator={false}
              contentContainerClassName="gap-3 px-4"
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/profile/[id]', params: { id: item.id } })}
                  className="w-56 flex-row items-center rounded-2xl border border-line bg-white p-3 dark:border-slate-700 dark:bg-slate-800"
                >
                  <Avatar uri={item.avatarUrl} name={item.displayName} size={46} />
                  <View className="ml-3 flex-1">
                    <View className="flex-row items-center">
                      <Text numberOfLines={1} className="flex-shrink font-display text-sm text-navy dark:text-slate-100">
                        {item.displayName}
                      </Text>
                      {item.verified && <VerifiedBadge size={15} />}
                    </View>
                    <Text numberOfLines={1} className="mt-0.5 text-xs text-muted dark:text-slate-400">
                      {item.profession || 'Usuario de la comunidad'}
                    </Text>
                  </View>
                </Pressable>
              )}
            />
          </View>
        )}

        {/* VISTA CUANDO SE SELECCIONA ALQUILERES */}
        {type === 'alquiler' ? (
          <View className="px-4 mb-5">
            <View className="mb-4 flex-row items-center justify-between">
              <View className="flex-row items-center gap-2">
                <View className="h-5 w-1 rounded-full bg-red-600"/>
                <Text className="font-display text-xl text-ink">{filteredAlquileres.length} resultados de Alquileres</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={() => router.push('/alquileres')} className="bg-red-600 px-4 py-3 rounded-xl">
                <Text className="text-white font-bold text-sm">+ Publicar</Text>
              </Pressable>
            </View>

            {filteredAlquileres.length === 0 ? (
              <EmptyState title="No hay alquileres" description="Sé el primero en publicar un alquiler." />
            ) : (
              <FlatList
                data={filteredAlquileres}
                horizontal
                showsHorizontalScrollIndicator={false}
                keyExtractor={(item) => item.id}
                contentContainerStyle={{ gap: 12 }}
                renderItem={({ item }) => (
                  <Pressable
                    accessibilityRole="button"
                    className="w-48 bg-white dark:bg-slate-800 rounded-2xl border border-line dark:border-slate-700 overflow-hidden"
                    onPress={() => router.push({ pathname: '/alquileres', params: { postId: item.id } })}
                  >
                    <View className="relative">
                      <Image source={{ uri: item.photos[0] ? photoUrl(item.photos[0]) : undefined }} className="w-full h-32 bg-gray-200 dark:bg-slate-700" />
                      <View className="absolute top-2 left-2 bg-red-600 px-2 py-0.5 rounded-md">
                        <Text className="text-white text-[11px] font-bold uppercase">ALQUILER</Text>
                      </View>
                    </View>
                    <View className="p-3">
                      <Text numberOfLines={2} className="font-medium text-sm text-ink mb-1">{item.title}</Text>
                      <Text className="font-bold text-sm text-emerald-600 mb-1">{rentalPrice(item)}</Text>
                      <Text className="text-[11px] text-muted mb-1">Garantía S/ {item.deposit}</Text>
                      <Text numberOfLines={1} className="text-[11px] text-muted">Publica: {rentalOwners[item.owner_id]?.display_name ?? '…'}</Text>
                    </View>
                  </Pressable>
                )}
              />
            )}
          </View>
        ) : (
          <>
            {!isSupabaseConfigured && <Text className="mb-3 px-4 font-sans text-xs text-muted">Vista de ejemplo · las publicaciones no son reales</Text>}
            {cached && <OfflineNotice onRetry={() => void refresh()} />}
            {isLoading ? <LoadingState /> : isError ? (
              <View><EmptyState icon="cloud-offline-outline" title="No pudimos cargar las publicaciones" description="Revisa tu conexión y vuelve a intentarlo." /><Pressable accessibilityRole="button" onPress={() => void refresh()} className="self-center p-3"><Text className="font-medium text-brand dark:text-rose-300">Reintentar</Text></Pressable></View>
            ) : listings.length === 0 ? (
              <EmptyState title="No encontramos resultados" description="Prueba otra palabra o selecciona Todo." />
            ) : (!browsing || discoveries.length > 0) && <ListingSection title={browsing ? 'Descubre lo que hay' : `${listings.length} resultados`} rows={browsing ? discoveries : listings} limit={browsing ? 8 : listings.length} showMap />}

            {browsing && promosInicio.length > 0 && <ListingSection title={paraTi.length ? 'Promociones para ti' : 'Promociones'} rows={promosInicio} accent="promotion" />}
            {browsing && needs.length > 0 && <ListingSection title="Se busca cerca de ti" rows={needs} accent="need" />}
            {browsing && services.length > 0 && <ListingSection title="Servicios para ti" rows={services} accent="service" />}

            {browsing && remainingListings.length > 0 && (
              <View className="mt-2 px-4">
                <View className="mb-3 flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <View className="h-5 w-1 rounded-full bg-navy" />
                    <Text className="font-display text-xl text-navy dark:text-slate-100">Más publicaciones</Text>
                  </View>
                  <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)/explore')} className="min-h-11 justify-center pl-3">
                    <Text className="font-medium text-xs text-navy dark:text-blue-300">Ver mapa →</Text>
                  </Pressable>
                </View>
                <View className="flex-row flex-wrap justify-between">
                  {remainingListings.slice(0, 20).map((item) => (
                    <View key={`grid-${item.id}`} className="w-[48.5%]">
                      <ListingCard listing={item} />
                    </View>
                  ))}
                </View>
              </View>
            )}
          </>
        )}

        <View className="mx-4 mb-3 mt-2 rounded-2xl border border-line dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
          <View className="flex-row items-center gap-2"><Ionicons name="location-outline" size={20} color={colors.red} /><Text className="font-display text-lg text-ink">Cerca de ti</Text></View>
          <Text className="mb-2 mt-1 font-sans text-xs leading-5 text-muted">{coordinates ? 'Publicaciones a menos de 15 km.' : 'Usa tu ubicación para encontrar opciones cercanas.'}</Text>
          {!!locationError && <Text accessibilityRole="alert" className="mb-2 text-xs text-muted">{locationError}</Text>}
          <Pressable accessibilityRole="button" disabled={isLocating} onPress={() => void (canAskAgain ? requestLocation() : openLocationSettings())} className="min-h-11 justify-center self-start rounded-xl bg-red-50 dark:bg-rose-950 px-4">
            <Text className="font-medium text-xs text-brand dark:text-rose-300">{isLocating ? 'Obteniendo ubicación…' : coordinates ? 'Actualizar ubicación' : canAskAgain ? 'Usar mi ubicación' : 'Revisar permisos'}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function ListingSection({ title, rows, showMap = false, limit = 8, accent }: { title: string; rows: Listing[]; showMap?: boolean; limit?: number; accent?: ListingType }) {
  const colors = useThemeColors();
  const barColor = accent ? listingColors[accent].foreground : colors.red;
  const pillBg = accent ? listingColors[accent].background : '#FFE4E6';
  return (
    <View className="mb-5">
      <View className="mb-2.5 flex-row items-center justify-between px-4">
        <View style={{ backgroundColor: pillBg }} className="flex-row items-center gap-2 rounded-full px-3 py-1">
          <View style={{ backgroundColor: barColor }} className="h-2.5 w-2.5 rounded-full" />
          <Text style={{ color: barColor }} className="font-display text-base">{title}</Text>
        </View>
        {showMap && <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)/explore')} className="min-h-11 justify-center pl-3"><Text className="font-medium text-xs text-brand dark:text-rose-300">Explorar →</Text></Pressable>}
      </View>
      <FlatList horizontal data={rows.slice(0, limit)} keyExtractor={(item) => item.id} renderItem={({ item }) => <ListingCard listing={item} horizontal compact />} showsHorizontalScrollIndicator={false} contentContainerClassName="px-4" />
    </View>
  );
}
