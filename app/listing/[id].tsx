import { FavoriteButton } from '@/features/guardados/favorite-button';
import { ReportListingModal } from '@/features/confianza/report';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { PublicReviews } from '@/features/confianza/reviews';
import { Avatar } from '@/components/avatar';
import { EmptyState } from '@/components/empty-state';
import { PrimaryButton } from '@/components/primary-button';
import { StarRating } from '@/components/star-rating';
import { VerifiedBadge } from '@/components/verified-badge';
import { listingColors, listingLabels } from '@/constants/theme';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useProtectedAction } from '@/hooks/use-protected-action';
import { useAuth } from '@/features/auth/auth-provider';
import { isSupabaseConfigured } from '@/lib/supabase';
import { fetchListing } from '@/services/listings';
import { openRemoteConversation, sendRemoteOffer } from '@/services/social';
import { useAppStore } from '@/stores/app-store';
import { formatMoney, getListingAmount } from '@/utils/format';
import { goBackOr } from '@/utils/navigation';

export default function ListingDetailScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const [carouselWidth, setCarouselWidth] = useState(Math.min(width, 760));
  const [photoIndex, setPhotoIndex] = useState(0);
  const carouselRef = useRef<FlatList<string>>(null);
  const localListing = useAppStore((state) => state.listings.find((item) => item.id === id));
  const remote = useQuery({ queryKey: ['listing', id], queryFn: () => fetchListing(id), enabled: isSupabaseConfigured && Boolean(id) });
  const listing = isSupabaseConfigured ? remote.data : localListing;
  const openConversation = useAppStore((state) => state.openConversation);
  const sendOffer = useAppStore((state) => state.sendOffer);
  const protect = useProtectedAction();
  const { session } = useAuth();
  const [offerVisible, setOfferVisible] = useState(false);
  const [offerAmount, setOfferAmount] = useState('');
  const [actionError, setActionError] = useState('');
  const [reportVisible, setReportVisible] = useState(false);
  const ownListing = Boolean(listing && session?.user.id === listing.ownerId);
  const amount = useMemo(() => listing ? getListingAmount(listing.price, listing.budget) : undefined, [listing]);
  const hasInfo = Boolean(listing && (listing.condition || listing.serviceArea || listing.availability || listing.homeService || listing.shippingAvailable));
  const palette = listing ? listingColors[listing.type] : undefined;

  const photoCount = listing?.images.length ?? 0;
  // Si cambia el ancho (girar el celular o redimensionar la web), se mantiene la foto actual.
  useEffect(() => {
    if (photoCount > 1) carouselRef.current?.scrollToOffset({ offset: photoIndex * carouselWidth, animated: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carouselWidth]);
  const goToPhoto = useCallback((index: number) => {
    const next = Math.max(0, Math.min(photoCount - 1, index));
    setPhotoIndex(next);
    carouselRef.current?.scrollToOffset({ offset: next * carouselWidth, animated: true });
  }, [carouselWidth, photoCount]);
  // Funciona con el dedo (celular) y con las flechas o la rueda (web): siempre se lee la posición real.
  const onPhotoScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / carouselWidth);
    if (next !== photoIndex && next >= 0 && next < photoCount) setPhotoIndex(next);
  };

  if (remote.isLoading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-canvas dark:bg-slate-900">
        <ActivityIndicator color={colors.red} />
        <Text className="mt-3 text-muted">Cargando publicación…</Text>
      </SafeAreaView>
    );
  }
  if (!listing || remote.isError) {
    return (
      <SafeAreaView className="flex-1 bg-canvas dark:bg-slate-900">
        <View className="px-5 pt-3"><Pressable onPress={() => goBackOr('/(tabs)')}><Ionicons name="arrow-back" size={25} color={colors.navy} /></Pressable></View>
        <EmptyState title="Publicación no disponible" description="Pudo ser pausada, finalizada o eliminada por su autor." />
      </SafeAreaView>
    );
  }

  const contact = () => protect(async () => {
    try {
      const conversationId = isSupabaseConfigured ? await openRemoteConversation(listing.id) : openConversation(listing).id;
      router.push({ pathname: '/conversation/[id]', params: { id: conversationId } });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'No se pudo abrir la conversación.');
    }
  }, `/listing/${listing.id}`);
  const submitOffer = async () => {
    const parsed = Number(offerAmount.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    try {
      const conversationId = isSupabaseConfigured ? await openRemoteConversation(listing.id) : openConversation(listing).id;
      if (isSupabaseConfigured) await sendRemoteOffer(conversationId, parsed);
      else sendOffer(conversationId, listing.id, parsed);
      setOfferVisible(false);
      router.push({ pathname: '/conversation/[id]', params: { id: conversationId } });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'No se pudo enviar la oferta.');
    }
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-white dark:bg-slate-900">
      <View className="absolute left-4 right-4 top-14 z-10 flex-row justify-between">
        <Pressable onPress={() => goBackOr('/(tabs)')} className="h-11 w-11 items-center justify-center rounded-full bg-white/95 shadow dark:bg-slate-800/95"><Ionicons name="arrow-back" size={24} color={colors.navy} /></Pressable>
        <FavoriteButton type="listing" id={listing.id} />
      </View>
      <ScrollView
        contentContainerClassName="pb-32"
        showsVerticalScrollIndicator={false}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && Math.abs(w - carouselWidth) > 2) setCarouselWidth(w);
        }}
      >
        <View>
        <FlatList
          ref={carouselRef}
          horizontal
          pagingEnabled
          onScroll={onPhotoScroll}
          scrollEventThrottle={16}
          getItemLayout={(_, index) => ({ length: carouselWidth, offset: carouselWidth * index, index })}
          data={listing.images.length ? listing.images : ['']}
          keyExtractor={(_, index) => String(index)}
          renderItem={({ item }) => (
            <View
              style={{ width: carouselWidth, height: 330 }}
              className="items-center justify-center bg-slate-100 dark:bg-slate-800"
            >
              {item ? (
                <Image
                  source={{ uri: item }}
                  style={{ width: '100%', height: '100%' }}
                  contentFit="contain"
                />
              ) : (
                <Ionicons name="image-outline" size={48} color={colors.muted} />
              )}
            </View>
          )}
          showsHorizontalScrollIndicator={false}
        />
        {photoCount > 1 && (
          <>
            <View pointerEvents="none" className="absolute bottom-3 right-3 rounded-full bg-black/60 px-3 py-1">
              <Text accessibilityLabel={`Foto ${photoIndex + 1} de ${photoCount}`} className="font-medium text-xs text-white">{photoIndex + 1} de {photoCount}</Text>
            </View>
            <View pointerEvents="none" className="absolute bottom-3 left-0 right-0 flex-row items-center justify-center gap-1.5">
              <View className="flex-row items-center gap-1.5 rounded-full bg-black/40 px-2.5 py-1.5">
                {listing.images.map((_, i) => (
                  <View key={i} className={`h-2 rounded-full ${i === photoIndex ? 'w-4 bg-white' : 'w-2 bg-white/50'}`} />
                ))}
              </View>
            </View>
            {Platform.OS === 'web' && (
              <>
                {photoIndex > 0 && (
                  <Pressable accessibilityRole="button" accessibilityLabel="Foto anterior" onPress={() => goToPhoto(photoIndex - 1)}
                    className="absolute left-3 top-1/2 -mt-5 h-10 w-10 items-center justify-center rounded-full bg-black/55">
                    <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
                  </Pressable>
                )}
                {photoIndex < photoCount - 1 && (
                  <Pressable accessibilityRole="button" accessibilityLabel="Foto siguiente" onPress={() => goToPhoto(photoIndex + 1)}
                    className="absolute right-3 top-1/2 -mt-5 h-10 w-10 items-center justify-center rounded-full bg-black/55">
                    <Ionicons name="chevron-forward" size={24} color="#FFFFFF" />
                  </Pressable>
                )}
              </>
            )}
          </>
        )}
        </View>
        <View className="px-5 py-5">
          <View style={palette ? { backgroundColor: palette.background } : undefined} className="self-start rounded-full px-3.5 py-1.5">
            <Text style={palette ? { color: palette.foreground } : undefined} className="font-medium text-[11px] uppercase tracking-wide">{listingLabels[listing.type]}</Text>
          </View>
          <Text className="mt-3 font-display text-3xl leading-9 text-navy dark:text-slate-100">{listing.title}</Text>
          <View className="mt-3 flex-row flex-wrap items-baseline rounded-2xl bg-red-50/70 px-4 py-3 dark:bg-slate-800">
            <Text className="font-display text-3xl text-brand dark:text-rose-300">{formatMoney(amount)}</Text>
            {listing.originalPrice != null && <Text className="ml-2 font-sans text-base text-muted line-through dark:text-slate-400">{formatMoney(listing.originalPrice)}</Text>}
            {listing.negotiable && <Text className="ml-3 rounded-full bg-white px-2.5 py-1 font-medium text-[11px] text-brand dark:text-rose-300 dark:bg-slate-700">NEGOCIABLE</Text>}
          </View>
          <View className="mt-4 flex-row items-center">
            <Ionicons name="star" size={17} color={colors.rating} />
            <Text className="ml-1 font-medium text-sm text-ink dark:text-slate-200">{!isSupabaseConfigured ? 'Demo' : listing.rating > 0 ? listing.rating.toFixed(1) : 'Sin reseñas'}</Text>
            <Ionicons name="location-outline" size={17} color={colors.muted} style={{ marginLeft: 16 }} />
            <Text className="ml-1 flex-1 font-sans text-sm text-muted dark:text-slate-400">{listing.city} · {listing.address}</Text>
          </View>
          <View className="my-5 h-px bg-line dark:bg-slate-800" />
          <Text className="font-display text-xl text-navy dark:text-blue-300">Descripción</Text>
          <Text className="mt-2.5 font-sans text-[15px] leading-6 text-ink dark:text-slate-300">{listing.description}</Text>
          {!ownListing && isSupabaseConfigured && <Pressable onPress={() => protect(() => setReportVisible(true), `/listing/${listing.id}`)} className="mt-3 flex-row items-center self-start py-1"><Ionicons name="flag-outline" size={15} color={colors.muted} /><Text className="ml-1 font-sans text-xs text-muted dark:text-slate-400">Reportar publicación</Text></Pressable>}
          {hasInfo && (
            <View className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 dark:border-slate-700 dark:bg-slate-800">
              <Text className="mb-3 font-display text-lg text-navy dark:text-blue-300">Información</Text>
              {Boolean(listing.condition) && <Info icon="sparkles-outline" text={`Condición: ${listing.condition}`} />}
              {Boolean(listing.serviceArea) && <Info icon="map-outline" text={`Zona de atención: ${listing.serviceArea}`} />}
              {Boolean(listing.availability) && <Info icon="time-outline" text={`Disponibilidad: ${listing.availability}`} />}
              {listing.homeService && <Info icon="home-outline" text="Atención a domicilio" />}
              {listing.shippingAvailable && <Info icon="cube-outline" text="Envío disponible" />}
            </View>
          )}
          <Pressable onPress={() => router.push({ pathname: '/profile/[id]', params: { id: listing.ownerId } })} className="mt-5 rounded-2xl border border-line bg-canvas p-4 dark:border-slate-700 dark:bg-slate-800">
            <Text className="mb-3 font-display text-xl text-navy dark:text-blue-300">Publicado por</Text>
            <View className="flex-row items-center">
              <Avatar uri={listing.ownerAvatar} name={listing.ownerName} size={58} />
              <View className="ml-3 flex-1">
                <View className="flex-row items-center">
                  <Text className="font-display text-lg text-ink dark:text-slate-100">{listing.ownerName}</Text>
                  {listing.ownerVerified && <VerifiedBadge size={18} />}
                </View>
                <Text className="mt-1 font-sans text-xs text-muted dark:text-slate-400">{listing.ownerProfession}</Text>
                <View className="mt-1.5">
                  <StarRating rating={isSupabaseConfigured ? listing.rating : 0} size={14} showValue />
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </View>
          </Pressable>
          <PublicReviews ownerId={listing.ownerId} listingId={listing.id}/>
          <View className="mt-5 h-36 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50 dark:border-slate-700 dark:bg-slate-800">
            <Ionicons name="map" size={34} color={colors.navy} />
            <Text className="mt-2 font-medium text-sm text-navy dark:text-blue-300">{listing.city}, {listing.region}</Text>
            <Text className="mt-1 font-sans text-xs text-muted dark:text-slate-400">Ubicación aproximada por seguridad</Text>
          </View>
        </View>
      </ScrollView>
      {Boolean(actionError) && <Pressable onPress={() => setActionError('')} style={{ bottom: Math.max(insets.bottom, 12) + 84 }} className="absolute left-5 right-5 z-20 rounded-xl bg-red-50 p-3 dark:bg-red-950"><Text className="text-center text-sm text-brand dark:text-red-300">{actionError}</Text></Pressable>}
      <View className="absolute bottom-0 left-0 right-0 flex-row gap-2 border-t border-line bg-white px-4 pt-3 dark:border-slate-800 dark:bg-slate-900" style={{ paddingBottom: Math.max(insets.bottom, 12) + 12 }}>
        {ownListing ? (
          <PrimaryButton label="Editar mi publicación" className="flex-1" onPress={() => router.push({ pathname: '/publish/[type]', params: { type: listing.type, listingId: listing.id } })} />
        ) : (
          <View className="flex-1 flex-row gap-2">
            <FavoriteButton type="listing" id={listing.id} />
            <PrimaryButton label="Contactar" variant="secondary" className="flex-1" onPress={contact} />
            <PrimaryButton label="Hacer oferta" className="flex-1" onPress={() => protect(() => { setOfferAmount(amount ? String(Math.round(amount * 0.9)) : ''); setOfferVisible(true); }, `/listing/${listing.id}`)} />
          </View>
        )}
      </View>
      <ReportListingModal listingId={listing.id} visible={reportVisible} onClose={() => setReportVisible(false)} />
      <Modal visible={offerVisible} transparent animationType="slide" onRequestClose={() => setOfferVisible(false)}>
        <Pressable className="flex-1 justify-end bg-black/40" onPress={() => setOfferVisible(false)}>
          <Pressable className="rounded-t-[32px] bg-white dark:bg-slate-800 p-6" style={{ paddingBottom: insets.bottom + 24 }} onPress={(event) => event.stopPropagation()}>
            <View className="mb-5 h-1 w-12 self-center rounded-full bg-line" /><Text className="font-display text-2xl text-navy">Haz una oferta</Text><Text className="mt-2 font-sans text-sm text-muted">Precio publicado: {formatMoney(amount)}</Text>
            <View className="my-6 flex-row items-center rounded-2xl border border-line dark:border-slate-700 px-4"><Text className="font-display text-2xl text-brand dark:text-rose-300">S/</Text><TextInput value={offerAmount} onChangeText={setOfferAmount} keyboardType="decimal-pad" className="ml-3 h-16 flex-1 font-display text-3xl text-ink" autoFocus /></View>
            <PrimaryButton label="Enviar oferta" onPress={() => void submitOffer()} /><Pressable onPress={() => setOfferVisible(false)} className="mt-3 py-3"><Text className="text-center font-medium text-muted">Cancelar</Text></Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function Info({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  const colors = useThemeColors();
  return <View className="mb-2 flex-row items-center"><Ionicons name={icon} size={18} color={colors.navy} /><Text className="ml-2 font-sans text-sm text-ink dark:text-slate-200">{text}</Text></View>;
}
