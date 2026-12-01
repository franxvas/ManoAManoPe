import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ActivityIndicator, Text, View } from "react-native";
import { PrimaryButton } from "@/components/primary-button";
import { useThemeColors } from '@/hooks/use-theme-colors';
import { isSupabaseConfigured } from "@/lib/supabase";
import { trustRpc } from "./api";
import {
  badges,
  FEW_REVIEWS,
  TrustIndicators,
  trustLevel,
  trustLevelInfo,
} from "./indicators";

const toneClass = {
  muted: "bg-gray-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200",
  info: "bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
  success: "bg-green-50 text-green-800 dark:bg-emerald-950 dark:text-emerald-200",
  warning: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-200",
} as const;
export function TrustSummary({
  ownerId,
  own = false,
}: {
  ownerId: string;
  own?: boolean;
}) {
  const colors = useThemeColors();
  const query = useQuery({
    queryKey: ["trust-summary", ownerId],
    queryFn: () =>
      trustRpc<TrustIndicators>("get_profile_trust", { p_owner_id: ownerId }),
    enabled: isSupabaseConfigured && Boolean(ownerId),
  });
  return (
    <View className="my-4 gap-3 rounded-2xl border border-line bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
      <Text className="font-display text-xl text-navy dark:text-slate-100">Actividad y confianza</Text>
      {!isSupabaseConfigured ? (
        <Text className="text-muted">
          Modo demostración: no se acredita identidad, antigüedad ni reputación
          real.
        </Text>
      ) : query.isLoading ? (
        <ActivityIndicator color={colors.red} />
      ) : query.isError ? (
        <>
          <Text accessibilityRole="alert" className="text-brand dark:text-rose-300">
            No pudimos verificar la actividad de este perfil.
          </Text>
          <PrimaryButton
            label="Reintentar"
            onPress={() => void query.refetch()}
          />
        </>
      ) : (
        query.data && (
          <>
            {(() => {
              const info = trustLevelInfo[trustLevel(query.data)];
              return (
                <View className="gap-1">
                  <Text
                    className={`self-start rounded-full px-3 py-1 text-sm font-medium ${toneClass[info.tone]}`}
                  >
                    Estado: {info.label}
                  </Text>
                  <Text className="text-xs text-muted">{info.description}</Text>
                </View>
              );
            })()}
            <Text className="text-ink">
              Miembro desde{" "}
              {new Date(query.data.joined_at).toLocaleDateString("es-PE", {
                month: "long",
                year: "numeric",
              })}
            </Text>
            <Text className="text-ink dark:text-slate-200">
              {query.data.completed_operations} operaciones completadas ·{" "}
              {query.data.confirmed_services} servicios confirmados
            </Text>
            {query.data.review_count > 0 &&
              query.data.review_count < FEW_REVIEWS && (
                <Text className="text-xs text-muted dark:text-slate-400">
                  Pocas reseñas: la nota se ajusta para no exagerar con una o
                  dos opiniones.
                </Text>
              )}
            {badges(query.data)
              .filter((badge) => !(query.data?.verified && badge.toLowerCase().includes("verificad")))
              .map((badge) => (
                <Text
                  key={badge}
                  className="self-start rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-navy dark:bg-slate-700 dark:text-slate-200"
                >
                  {badge}
                </Text>
              ))}
            {own && !query.data.verified && (
              <PrimaryButton
                label="Verificar mi identidad con DNI"
                variant="secondary"
                onPress={() => router.push("/confianza/verificar")}
              />
            )}
          </>
        )
      )}
    </View>
  );
}
