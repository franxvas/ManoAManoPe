import { useQuery } from "@tanstack/react-query";
import { fetchMyListings } from "@/services/listings";
import { ShareProfileButton } from "@/components/share-profile-button";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PrimaryButton } from "@/components/primary-button";
import { isSupabaseConfigured } from "@/lib/supabase";
import { TrustSummary } from "@/features/confianza/summary";
import { PublicReviews } from "@/features/confianza/reviews";
import { Avatar } from "@/components/avatar";
import { ScreenHeader } from "@/components/screen-header";
import { StarRating } from "@/components/star-rating";
import { VerificationLabels } from "@/components/verification-labels";
import { VerifiedBadge } from "@/components/verified-badge";
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useAuth } from "@/features/auth/auth-provider";
import { useListings } from "@/hooks/use-listings";
import { useProfile } from "@/hooks/use-profile";

const menuItems: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  route:
    | "/profile/edit"
    | "/profile/my-listings"
    | "/profile/favorites"
    | "/profile/account"
    | "/profile/notification-settings"
    | "/profile/help";
}[] = [
  {
    label: "Editar perfil",
    icon: "create-outline",
    route: "/profile/edit",
  },
  {
    label: "Mis publicaciones",
    icon: "albums-outline",
    route: "/profile/my-listings",
  },
  {
    label: "Mis guardados",
    icon: "heart-outline",
    route: "/profile/favorites",
  },
  {
    label: "Cuenta y seguridad",
    icon: "shield-checkmark-outline",
    route: "/profile/account",
  },
  {
    label: "Notificaciones",
    icon: "notifications-outline",
    route: "/profile/notification-settings",
  },
  {
    label: "Centro de ayuda",
    icon: "help-circle-outline",
    route: "/profile/help",
  },
];

export default function ProfileScreen() {
  const colors = useThemeColors();
  const { profile, isError, refresh } = useProfile();

  const { listings: allListings } = useListings("", undefined, false);

  const myListings = useQuery({
    queryKey: ["my-listings", profile?.id],
    queryFn: fetchMyListings,
    enabled: isSupabaseConfigured && Boolean(profile?.id),
  });
  const listings = (isSupabaseConfigured ? myListings.data ?? [] : allListings)
    .filter((item) => item.ownerId === profile?.id);
  const publicationCount = isSupabaseConfigured && !myListings.data ? "—" : String(listings.length);

  const { signOut, isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-canvas px-6 dark:bg-slate-900">
        <Ionicons name="person-circle-outline" size={72} color={colors.navy} />

        <Text className="mt-4 font-display text-2xl text-navy dark:text-slate-100">
          Tu perfil te está esperando
        </Text>

        <Text className="mt-2 text-center font-sans text-muted dark:text-slate-400">
          Inicia sesión para publicar, guardar favoritos y construir tu
          reputación.
        </Text>

        <Pressable
          onPress={() =>
            router.push({
              pathname: "/(auth)/login",
              params: {
                returnTo: "/(tabs)/profile",
              },
            })
          }
          className="mt-6 rounded-2xl bg-brand px-8 py-4"
        >
          <Text className="font-medium text-white">Iniciar sesión</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (!profile && isError) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-canvas px-6 dark:bg-slate-900">
        <Text className="font-display text-2xl text-navy dark:text-slate-100">
          No pudimos cargar tu perfil
        </Text>

        <Text className="mt-2 text-center text-muted dark:text-slate-400">
          Revisa tu conexión e inténtalo otra vez.
        </Text>

        <Pressable
          onPress={() => void refresh()}
          className="mt-5 rounded-xl bg-brand px-6 py-3"
        >
          <Text className="font-medium text-white">Reintentar</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (!profile) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-canvas dark:bg-slate-900">
        <Text className="font-medium text-navy dark:text-slate-100">Cargando perfil…</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-canvas dark:bg-slate-900">
      <ScrollView
        contentContainerClassName="pb-36"
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader title="Perfil" />

        <View className="relative mx-5 h-36 overflow-hidden rounded-t-3xl bg-navy dark:bg-slate-700">
          {Boolean(profile.coverUrl) && (
            <Image
              source={{ uri: profile.coverUrl }}
              className="h-full w-full opacity-70"
              contentFit="cover"
            />
          )}
        </View>

        <View className="mx-5 rounded-b-3xl bg-white px-4 pb-5 dark:bg-slate-800">
          <View className="-mt-8 flex-row items-end justify-between">
            <View className="rounded-full border-4 border-white dark:border-slate-900">
              <Avatar
                uri={profile.avatarUrl}
                name={profile.displayName}
                size={76}
              />
            </View>

            <Pressable
              onPress={() => router.push("/profile/edit")}
              className="mb-2 rounded-full border border-line bg-canvas px-4 py-2 dark:border-slate-600 dark:bg-slate-900"
            >
              <Text className="font-medium text-xs text-navy dark:text-slate-100">
                Editar perfil
              </Text>
            </Pressable>
          </View>

          <View className="mt-3 flex-row items-center">
            <Text className="font-display text-2xl text-navy dark:text-slate-100">
              {profile.displayName}
            </Text>
            {profile.verified && <VerifiedBadge size={22} />}
          </View>
          <VerificationLabels professional={profile.professionalVerified} business={profile.businessVerified} />

          <Text className="mt-1 font-sans text-sm text-muted dark:text-slate-400">
            {profile.profession}
          </Text>

          <Text className="mt-3 font-sans leading-5 text-ink dark:text-slate-200">
            {profile.bio}
          </Text>

          <View className="mt-5 flex-row rounded-2xl bg-canvas py-4 dark:bg-slate-900">
            <Stat value={publicationCount} label="Publicaciones" />

            <View className="flex-1 items-center border-r border-line dark:border-slate-700">
              <Text className="font-display text-xl text-navy dark:text-slate-100">
                {isSupabaseConfigured ? profile.ratingAverage.toFixed(1) : "—"}
              </Text>
              {isSupabaseConfigured && (
                <View className="mt-1">
                  <StarRating rating={profile.ratingAverage} size={16} single />
                </View>
              )}
              <Text className="mt-1 font-sans text-[11px] text-muted dark:text-slate-400">
                Valoración
              </Text>
            </View>

            <Stat
              value={isSupabaseConfigured ? String(profile.ratingCount) : "—"}
              label="Reseñas"
              last
            />
          </View>
        </View>

        <View className="px-5 py-3">
          <TrustSummary ownerId={profile.id} own />
          <PrimaryButton
            label="Portafolio"
            onPress={() => router.push("/portafolio")}
          />
          <View className="my-3"><ShareProfileButton id={profile.id} name={profile.displayName} /></View><PublicReviews ownerId={profile.id} />
        </View>
        <View className="mx-5 mt-3 rounded-3xl bg-white px-4 py-2 dark:bg-slate-800">
          {menuItems.map((item) => (
            <Pressable
              key={item.label}
              onPress={() => router.push(item.route)}
              className="flex-row items-center border-t border-line py-4 dark:border-slate-700"
            >
              <Ionicons name={item.icon} size={22} color={colors.navy} />

              <Text className="ml-3 flex-1 font-medium text-sm text-ink dark:text-slate-200">
                {item.label}
              </Text>

              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          ))}

          <Pressable
            onPress={() =>
              void signOut().then(() => router.replace("/(auth)/welcome"))
            }
            className="flex-row items-center border-t border-line py-4 dark:border-slate-700"
          >
            <Ionicons name="log-out-outline" size={22} color={colors.red} />

            <Text className="ml-3 font-medium text-sm text-brand dark:text-rose-400">
              Cerrar sesión
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({
  value,
  label,
  last = false,
}: {
  value: string;
  label: string;
  last?: boolean;
}) {
  return (
    <View
      className={`flex-1 items-center ${last ? "" : "border-r border-line dark:border-slate-700"}`}
    >
      <Text className="font-display text-xl text-navy dark:text-slate-100">{value}</Text>

      <Text className="mt-1 font-sans text-[11px] text-muted dark:text-slate-400">{label}</Text>
    </View>
  );
}
