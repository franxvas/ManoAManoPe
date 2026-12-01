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
import { VerifiedBadge } from "@/components/verified-badge";
import { colors } from "@/constants/theme";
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
  const { profile, isError, refresh } = useProfile();

  const { listings: allListings } = useListings();

  const listings = allListings.filter((item) => item.ownerId === profile?.id);

  const { signOut, isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-canvas px-6">
        <Ionicons name="person-circle-outline" size={72} color={colors.navy} />

        <Text className="mt-4 font-display text-2xl text-navy">
          Tu perfil te está esperando
        </Text>

        <Text className="mt-2 text-center font-sans text-muted">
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
      <SafeAreaView className="flex-1 items-center justify-center bg-canvas px-6">
        <Text className="font-display text-2xl text-navy">
          No pudimos cargar tu perfil
        </Text>

        <Text className="mt-2 text-center text-muted">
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
      <SafeAreaView className="flex-1 items-center justify-center bg-canvas">
        <Text className="font-medium text-navy">Cargando perfil…</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-canvas">
      <ScrollView
        contentContainerClassName="pb-36"
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader title="Perfil" />

        <View className="relative mx-5 h-28 overflow-hidden rounded-3xl bg-navy">
          {Boolean(profile.coverUrl) && (
            <Image
              source={{ uri: profile.coverUrl }}
              className="h-full w-full opacity-70"
              contentFit="cover"
            />
          )}
        </View>

        <View className="mx-5 rounded-b-3xl bg-white px-4 pb-5">
          <View className="-mt-8 flex-row items-end justify-between">
            <View className="rounded-full border-4 border-white">
              <Avatar
                uri={profile.avatarUrl}
                name={profile.displayName}
                size={76}
              />
            </View>

            <Pressable
              onPress={() => router.push("/profile/edit")}
              className="mb-2 rounded-full border border-navy px-4 py-2"
            >
              <Text className="font-medium text-xs text-navy">
                Editar perfil
              </Text>
            </Pressable>
          </View>

          <View className="mt-3 flex-row items-center">
            <Text className="font-display text-2xl text-navy">
              {profile.displayName}
            </Text>
            {profile.verified && <VerifiedBadge size={22} />}
          </View>

          <Text className="mt-1 font-sans text-sm text-muted">
            {profile.profession}
          </Text>

          <Text className="mt-3 font-sans leading-5 text-ink">
            {profile.bio}
          </Text>

          <View className="mt-5 flex-row rounded-2xl bg-canvas py-4">
            <Stat value={String(listings.length)} label="Publicaciones" />

            <View className="flex-1 items-center border-r border-line">
              <Text className="font-display text-xl text-navy">
                {isSupabaseConfigured ? profile.ratingAverage.toFixed(1) : "—"}
              </Text>
              {isSupabaseConfigured && (
                <View className="mt-1">
                  <StarRating rating={profile.ratingAverage} size={16} single />
                </View>
              )}
              <Text className="mt-1 font-sans text-[11px] text-muted">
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
          <PublicReviews ownerId={profile.id} />
        </View>
        <View className="mx-5 mt-3 rounded-3xl bg-white px-4 py-2">
          {menuItems.map((item) => (
            <Pressable
              key={item.label}
              onPress={() => router.push(item.route)}
              className="flex-row items-center border-t border-line py-4"
            >
              <Ionicons name={item.icon} size={22} color={colors.navy} />

              <Text className="ml-3 flex-1 font-medium text-sm text-ink">
                {item.label}
              </Text>

              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          ))}

          <Pressable
            onPress={() =>
              void signOut().then(() => router.replace("/(auth)/welcome"))
            }
            className="flex-row items-center border-t border-line py-4"
          >
            <Ionicons name="log-out-outline" size={22} color={colors.red} />

            <Text className="ml-3 font-medium text-sm text-brand">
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
      className={`flex-1 items-center ${last ? "" : "border-r border-line"}`}
    >
      <Text className="font-display text-xl text-navy">{value}</Text>

      <Text className="mt-1 font-sans text-[11px] text-muted">{label}</Text>
    </View>
  );
}
