import { Ionicons } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PrimaryButton } from "@/components/primary-button";
import { ScreenHeader } from "@/components/screen-header";
import { useThemeColors } from '@/hooks/use-theme-colors';
import { isSupabaseConfigured } from "@/lib/supabase";
import { trustRpc } from "@/features/confianza/api";
import { submitRemoteReview } from "@/services/social";
export default function ReviewScreen() {
  const colors = useThemeColors();
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const cache = useQueryClient();
  const lock = useRef(false);
  const [rating, setRating] = useState(0),
    [comment, setComment] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [done, setDone] = useState(false);
  const context = useQuery({
    queryKey: ["review-context", conversationId],
    queryFn: () =>
      trustRpc<{ completed: boolean; reviewed: boolean; can_review?: boolean }>(
        "get_review_context",
        { p_conversation_id: conversationId },
      ),
    enabled: isSupabaseConfigured && Boolean(conversationId),
  });
  const goHome = () => router.replace("/(tabs)");
  // Recién enviada la reseña: se muestra el agradecimiento y luego vuelve al inicio solo.
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => router.replace("/(tabs)"), 2500);
    return () => clearTimeout(timer);
  }, [done]);
  async function submit() {
    if (lock.current) return;
    setError("");
    if (!rating) {
      setError("Elige una calificación de una a cinco estrellas.");
      return;
    }
    if (!context.data?.completed || context.data.reviewed || context.data.can_review === false) return;
    lock.current = true;
    setBusy(true);
    try {
      await submitRemoteReview(conversationId, rating, comment.trim());
      setDone(true);
      await Promise.all(
        [
          "review-context",
          "public-reviews",
          "trust-summary",
          "public-profile",
          "profile",
          "listings",
        ].map((key) => cache.invalidateQueries({ queryKey: [key] })),
      );
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "No se pudo publicar. Puedes reintentar sin duplicar la reseña.",
      );
      await context.refetch();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-canvas dark:bg-slate-900">
      <ScreenHeader title="Reseña del trato" showBack />
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="p-5 gap-4 pb-12"
        >
          {!isSupabaseConfigured ? (
            <Text className="text-muted">
              Las reseñas reales requieren una operación completada en Supabase.
              No se publican opiniones ficticias en modo demo.
            </Text>
          ) : context.isLoading ? (
            <ActivityIndicator color={colors.red} />
          ) : context.isError ? (
            <>
              <Text accessibilityRole="alert" className="text-brand dark:text-rose-300">
                {context.error.message}
              </Text>
              <PrimaryButton
                label="Reintentar"
                onPress={() => void context.refetch()}
              />
            </>
          ) : done || context.data?.reviewed ? (
            <View className="items-center gap-3 rounded-2xl bg-white dark:bg-slate-800 p-6">
              <Ionicons name="checkmark-circle" size={56} color={colors.success} />
              <Text className="font-display text-xl text-navy">¡Gracias por tu reseña!</Text>
              <Text className="text-center text-sm text-muted">
                {done
                  ? "Te llevamos al inicio en unos segundos…"
                  : "Tu reseña ya fue registrada. Las reseñas no se editan ni se duplican."}
              </Text>
              <View className="w-full">
                <PrimaryButton label="Ir al inicio" onPress={goHome} />
              </View>
            </View>
          ) : context.data?.can_review === false ? (
            <View className="gap-3 rounded-2xl bg-white dark:bg-slate-800 p-6">
              <Text className="font-display text-xl text-navy">Esta reseña no es para ti</Text>
              <Text className="text-sm leading-5 text-muted">
                Solo quien compró o recibió el servicio puede calificar a quien vendió o prestó el servicio. Cuando la persona te califique, la verás en tu perfil.
              </Text>
              <PrimaryButton label="Ir al inicio" onPress={goHome} />
            </View>
          ) : !context.data?.completed ? (
            <Text className="text-muted">
              Primero debe completarse la operación. En servicios, ambas partes
              deben confirmar la finalización con código.
            </Text>
          ) : (
            <View className="rounded-2xl bg-white dark:bg-slate-800 p-4 gap-4">
              <Text className="font-display text-xl text-navy">
                ¿Cómo fue tu experiencia?
              </Text>
              <Text className="text-sm text-muted">
                Califica el trato realizado. No incluyas teléfonos, direcciones
                ni información privada. Una vez publicada no podrás editarla.
              </Text>
              <View className="flex-row justify-center">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Pressable
                    key={star}
                    accessibilityRole="button"
                    accessibilityLabel={`${star} estrellas`}
                    accessibilityState={{ selected: rating === star }}
                    disabled={busy}
                    onPress={() => setRating(star)}
                    className="h-12 w-12 items-center justify-center"
                  >
                    <Ionicons
                      name={star <= rating ? "star" : "star-outline"}
                      size={32}
                      color={colors.rating}
                    />
                  </Pressable>
                ))}
              </View>
              <TextInput
                accessibilityLabel="Comentario de la reseña"
                value={comment}
                onChangeText={setComment}
                editable={!busy}
                multiline
                maxLength={1000}
                placeholder="Comentario opcional"
                textAlignVertical="top"
                className="min-h-32 rounded-xl border border-line dark:border-slate-700 p-4 text-ink"
              />
              <Text className="text-xs text-muted">{comment.length}/1000</Text>
              <PrimaryButton
                label="Publicar reseña"
                loading={busy}
                onPress={() => void submit()}
              />
            </View>
          )}
          {Boolean(error) && (
            <Text accessibilityRole="alert" className="text-brand dark:text-rose-300">
              {error}
            </Text>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
