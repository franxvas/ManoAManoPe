import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PrimaryButton } from "@/components/primary-button";
import { ScreenHeader } from "@/components/screen-header";
import { VerifiedBadge } from "@/components/verified-badge";
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useAuth } from "@/features/auth/auth-provider";
import { useProfile } from "@/hooks/use-profile";
import { supabase } from "@/lib/supabase";
import { goBackOr } from "@/utils/navigation";
import { router } from "expo-router";

export default function VerifyIdentityScreen() {
  const colors = useThemeColors();
  const { session } = useAuth();
  const { profile } = useProfile();
  const cache = useQueryClient();
  const [dni, setDni] = useState("");
  const [legalName, setLegalName] = useState(profile?.displayName ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const isVerified = done || Boolean(profile?.verified);

  const verify = async () => {
    if (!/^\d{8}$/.test(dni)) {
      return setError("Ingresa un número de DNI válido de 8 dígitos numéricos.");
    }
    if (legalName.trim().length < 4) {
      return setError("Ingresa tu nombre completo tal como figura en tu DNI.");
    }
    if (!supabase || !session) {
      return setError("Debes iniciar sesión con una cuenta real para verificar tu identidad.");
    }
    setBusy(true);
    setError("");
    const { data, error: fnError } = await supabase.functions.invoke("verify-dni", {
      body: { dni, legalName: legalName.trim() },
    });
    setBusy(false);

    if (fnError || !data?.verified) {
      let message = "No pudimos completar la verificación de identidad en este momento.";
      try {
        const body = await (fnError as { context?: Response })?.context?.json();
        if (body?.error) message = body.error;
      } catch {}
      return setError(message);
    }

    setDone(true);
    void cache.invalidateQueries({ queryKey: ["trust-summary"] });
    void cache.invalidateQueries({ queryKey: ["profile"] });
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-canvas dark:bg-slate-900">
      <ScreenHeader title="Verificar identidad" showBack backFallback="/(tabs)/profile" />
      <ScrollView contentContainerClassName="gap-4 p-5 pb-12" keyboardShouldPersistTaps="handled">
        {isVerified ? (
          <View className="gap-4 rounded-3xl border border-green-200 bg-white dark:bg-slate-800 p-6">
            <View className="flex-row items-center gap-3">
              <View className="h-12 w-12 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-950">
                <Ionicons name="shield-checkmark" size={26} color="#1877F2" />
              </View>
              <View className="flex-1">
                <View className="flex-row items-center">
                  <Text className="font-display text-2xl text-navy">Identidad verificada</Text>
                  <VerifiedBadge size={22} />
                </View>
                <Text className="mt-0.5 text-xs text-muted">
                  Documento validado ante RENIEC
                </Text>
              </View>
            </View>
            <Text className="leading-5 text-ink">
              Tu perfil ahora muestra la insignia azul de verificación junto a tu nombre y no
              tienes límite diario de publicaciones.
            </Text>
            <PrimaryButton label="Volver a mi perfil" onPress={() => goBackOr("/(tabs)/profile")} />
          </View>
        ) : (
          <View className="gap-4 rounded-3xl border border-line dark:border-slate-700 bg-white dark:bg-slate-800 p-5">
            <View className="flex-row items-center gap-3">
              <View className="h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950">
                <Ionicons name="card-outline" size={22} color={colors.navy} />
              </View>
              <View className="flex-1">
                <Text className="font-display text-xl text-navy">
                  Formato de verificación con DNI
                </Text>
                <Text className="text-xs text-muted">
                  Validación oficial con RENIEC · 1 DNI por cuenta
                </Text>
              </View>
            </View>

            <View className="gap-2 rounded-2xl bg-canvas dark:bg-slate-900 p-4">
              <Text className="font-medium text-xs uppercase tracking-wide text-navy">
                Requisitos antes de enviar
              </Text>
              <Text className="text-xs leading-5 text-ink">
                • Tu nombre y apellido en el perfil ({profile?.displayName ?? "tu cuenta"}) deben coincidir con tu DNI.
              </Text>
              <Text className="text-xs leading-5 text-ink">
                • Cada DNI solo puede vincularse a una única cuenta verificada.
              </Text>
              <Text className="text-xs leading-5 text-ink">
                • No almacenamos tu número de DNI en texto plano (Ley 29733).
              </Text>
            </View>

            <View className="gap-1.5">
              <Text className="font-medium text-sm text-navy">Nombre completo (según DNI)</Text>
              <TextInput
                value={legalName}
                onChangeText={(t) => {
                  setLegalName(t);
                  if (error) setError("");
                }}
                placeholder="Ej. Carlos Galoc Valle"
                placeholderTextColor={colors.muted}
                autoCapitalize="words"
                className="rounded-xl border border-line bg-canvas px-4 py-3 text-base text-ink"
              />
              <Text className="text-[11px] text-muted">
                Solo se usa para validar ante RENIEC y no se mostrará si usas otro nombre en tu perfil.
              </Text>
            </View>

            <View className="gap-1.5">
              <View className="flex-row items-center justify-between">
                <Text className="font-medium text-sm text-navy">Número de DNI</Text>
                <Text className="text-xs text-muted">{dni.length}/8 dígitos</Text>
              </View>
              <TextInput
                value={dni}
                onChangeText={(t) => {
                  setDni(t.replace(/\D/g, "").slice(0, 8));
                  if (error) setError("");
                }}
                placeholder="Ej. 71234567"
                placeholderTextColor={colors.muted}
                keyboardType="number-pad"
                maxLength={8}
                accessibilityLabel="Número de DNI de 8 dígitos"
                className="rounded-xl border border-line dark:border-slate-700 bg-canvas dark:bg-slate-900 px-4 py-3.5 text-lg tracking-widest text-ink"
              />
            </View>

            {Boolean(error) && (
              <View
                accessibilityRole="alert"
                className="flex-row items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 dark:bg-rose-950 p-3.5"
              >
                <Ionicons name="alert-circle" size={20} color={colors.red} />
                <Text className="flex-1 text-sm leading-5 text-brand dark:text-rose-300">{error}</Text>
              </View>
            )}

            <PrimaryButton
              label={busy ? "Validando en RENIEC…" : "Enviar y verificar identidad"}
              loading={busy}
              disabled={busy || dni.length !== 8 || legalName.trim().length < 4}
              onPress={() => void verify()}
            />
          </View>
        )}
        <PrimaryButton label="Verificación profesional o de negocio" variant="outline" onPress={() => router.push("/confianza/profesional")} />
      </ScrollView>
    </SafeAreaView>
  );
}
