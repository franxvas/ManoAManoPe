import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, Text, View } from "react-native";
import { PrimaryButton } from "@/components/primary-button";
import { StarRating } from "@/components/star-rating";
import { trustRpc } from "./api";
import { isSupabaseConfigured } from "@/lib/supabase";
import { useThemeColors } from '@/hooks/use-theme-colors';
interface Review {
  id: string;
  rating: number;
  comment: string | null;
  reviewer_name: string;
  operation_type: string;
  created_at: string;
}
export function PublicReviews({
  ownerId,
  listingId,
}: {
  ownerId: string;
  listingId?: string;
}) {
  const colors = useThemeColors();
  const query = useQuery({
    queryKey: ["public-reviews", ownerId, listingId],
    queryFn: () =>
      trustRpc<Review[]>("list_public_reviews", {
        p_owner_id: ownerId,
        p_listing_id: listingId ?? null,
      }),
    enabled: isSupabaseConfigured,
  });
  const names: Record<string, string> = {
    service: "Servicio",
    product: "Compra de producto",
    promotion: "Promoción",
    need: "Acuerdo de ayuda",
  };
  return (
    <View className="mt-5 gap-3 rounded-2xl border border-line bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
      <Text className="font-display text-xl text-navy dark:text-slate-100">Reseñas</Text>
      {!isSupabaseConfigured ? (
        <Text className="text-muted">
          No hay reputación real en modo demostración.
        </Text>
      ) : query.isLoading ? (
        <ActivityIndicator color={colors.red} />
      ) : query.isError ? (
        <>
          <Text accessibilityRole="alert" className="text-brand dark:text-rose-300">
            No pudimos cargar las reseñas.
          </Text>
          <PrimaryButton
            label="Reintentar"
            onPress={() => void query.refetch()}
          />
        </>
      ) : !query.data?.length ? (
        <Text className="text-muted">Sin reseñas todavía.</Text>
      ) : (
        <>
          {query.data.map((r) => (
            <View key={r.id} className="border-t border-line pt-3 dark:border-slate-700">
              <View className="flex-row items-center justify-between gap-2">
                <Text className="flex-1 font-medium text-ink dark:text-slate-100" numberOfLines={1}>
                  {r.reviewer_name}
                </Text>
                <StarRating rating={r.rating} size={14} showValue />
              </View>
              <Text className="mt-1 text-xs text-muted dark:text-slate-400">
                {names[r.operation_type] ?? "Operación"} ·{" "}
                {new Date(r.created_at).toLocaleDateString("es-PE")}
              </Text>
              {Boolean(r.comment) && (
                <Text className="mt-2 text-sm text-ink dark:text-slate-300">{r.comment}</Text>
              )}
            </View>
          ))}
          {query.data.length === 20 && (
            <Text className="text-xs text-muted">
              Mostrando las 20 reseñas más recientes.
            </Text>
          )}
        </>
      )}
    </View>
  );
}
