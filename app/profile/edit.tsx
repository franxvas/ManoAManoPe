import { zodResolver } from "@hookform/resolvers/zod";
import { usePhotoPicker } from "@/hooks/use-photo-picker";
import { PHOTO_GUIDANCE } from "@/utils/image-format";
import { Image } from "expo-image";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { z } from "zod";

import { PeruLocationPicker } from "@/components/peru-location-picker";
import { goBackOr } from "@/utils/navigation";
import { Avatar } from "@/components/avatar";
import { FormField } from "@/components/form-field";
import { PrimaryButton } from "@/components/primary-button";
import { ScreenHeader } from "@/components/screen-header";
import { useProfile } from "@/hooks/use-profile";
import { isSupabaseConfigured } from "@/lib/supabase";
import { uploadRemoteAvatar, uploadRemoteCover } from "@/services/profile";
import type { Profile } from "@/types/domain";

const schema = z.object({
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._]*$/, "Solo letras, números, puntos o guion bajo")
    .refine((v) => v.length === 0 || (v.length >= 3 && v.length <= 30), "Entre 3 y 30 caracteres")
    .optional(),
  displayName: z.string().min(3, "Ingresa tu nombre"),
  profession: z.string().min(2, "Ingresa tu ocupación"),
  bio: z.string().max(300, "Máximo 300 caracteres"),
  phone: z.string().optional(),
  city: z.string().min(2, "Ingresa tu ciudad"),
  region: z.string().min(2, "Ingresa tu región"),
  serviceArea: z.string().optional(),
  availability: z.string().optional(),
  avatarUrl: z.string(),
  coverUrl: z.string().optional(),
});
type Values = z.infer<typeof schema>;

const FIELD_LABELS: Record<string, string> = {
  username: "Nombre de usuario",
  displayName: "Nombre",
  profession: "Profesión u ocupación",
  bio: "Biografía",
  city: "Distrito o ciudad",
  region: "Región",
};

// El servidor devuelve objetos que no son Error: sin esto el usuario solo veía un mensaje genérico.
function describeSaveError(error: unknown): string {
  const e = (error ?? {}) as { code?: string; message?: string; details?: string };
  const text = `${e.message ?? ""} ${e.details ?? ""}`.toLowerCase();
  if (e.code === "23505" || text.includes("profiles_username") || text.includes("duplicate key"))
    return "Ese nombre de usuario ya está en uso. Prueba con otro.";
  if (e.code === "42501" || text.includes("permission denied"))
    return "No se pudo guardar: la base de datos no permite cambiar ese dato (suele pasar con el nombre de usuario). Avisa al equipo para habilitarlo.";
  if (text.includes("network") || text.includes("fetch"))
    return "Sin conexión. Revisa tu internet e inténtalo otra vez.";
  return e.message ? `No se pudo guardar: ${e.message}` : "No se pudo actualizar el perfil.";
}

export default function EditProfileScreen() {
  const { profile, updateProfile, isError, refresh } = useProfile();
  if (isError && !profile) {
    return (
      <SafeAreaView className="flex-1 bg-canvas dark:bg-slate-900">
        <ScreenHeader title="Editar perfil" showBack backFallback="/(tabs)/profile" />
        <View className="gap-4 p-5">
          <Text accessibilityRole="alert" className="text-ink">No pudimos cargar tu perfil. Revisa tu conexión.</Text>
          <PrimaryButton label="Reintentar" onPress={() => void refresh()} />
        </View>
      </SafeAreaView>
    );
  }
  if (!profile)
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-canvas dark:bg-slate-900">
        <Text className="font-medium text-navy dark:text-slate-100">Cargando perfil…</Text>
      </SafeAreaView>
    );
  return <EditProfileForm profile={profile} updateProfile={updateProfile} />;
}

function EditProfileForm({
  profile,
  updateProfile,
}: {
  profile: Profile;
  updateProfile: (changes: Partial<Profile>) => Promise<void>;
}) {
  const [submitError, setSubmitError] = useState("");
  const { pick, isProcessing } = usePhotoPicker(setSubmitError);
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: profile,
  });
  const avatarUrl = useWatch({ control, name: "avatarUrl" });
  const coverUrl = useWatch({ control, name: "coverUrl" });
  const region = useWatch({ control, name: "region" }),
    city = useWatch({ control, name: "city" });
  const chooseAvatar = async () => {
    const [photo] = await pick('library', { allowsEditing: true, aspect: [1, 1] });
    if (photo) setValue('avatarUrl', photo.uri, { shouldDirty: true });
  };
  const chooseCover = async () => {
    const [photo] = await pick('library', { allowsEditing: true, aspect: [16, 7] });
    if (photo) setValue('coverUrl', photo.uri, { shouldDirty: true });
  };
  const submit = handleSubmit(async (values) => {
    if (isProcessing) return;
    setSubmitError("");
    try {
      const avatarUrl =
        isSupabaseConfigured && values.avatarUrl && !values.avatarUrl.startsWith("http")
          ? await uploadRemoteAvatar(values.avatarUrl)
          : values.avatarUrl;
      const coverUrl =
        isSupabaseConfigured &&
        values.coverUrl &&
        !values.coverUrl.startsWith("http")
          ? await uploadRemoteCover(values.coverUrl)
          : values.coverUrl;
      await updateProfile({ ...values, avatarUrl, coverUrl });
      goBackOr("/(tabs)/profile");
    } catch (error) {
      setSubmitError(describeSaveError(error));
    }
  }, (invalid) => {
    // Los errores de cada campo pueden quedar fuera de pantalla: se resumen junto al botón.
    const detalle = Object.entries(invalid)
      .map(([name, err]) => `${FIELD_LABELS[name] ?? name}: ${(err as { message?: string })?.message ?? "revisa este dato"}`)
      .join(" · ");
    setSubmitError(`No se pudo guardar. Corrige → ${detalle}`);
  });
  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-canvas dark:bg-slate-900">
      <ScreenHeader title="Editar perfil" showBack />
      <Text className="px-6 py-2 text-xs text-muted dark:text-slate-400">{isProcessing ? "Preparando fotografía…" : PHOTO_GUIDANCE}</Text>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerClassName="px-5 pb-10 pt-5"
          keyboardShouldPersistTaps="handled"
        >
          <Pressable
            onPress={() => void chooseCover()}
            disabled={isProcessing || isSubmitting}
            accessibilityRole="button" accessibilityLabel="Cambiar portada"
            className="mb-4 h-40 overflow-hidden rounded-2xl bg-navy"
          >
            {coverUrl ? (
              <Image
                source={{ uri: coverUrl }}
                className="h-full w-full opacity-70"
                contentFit="cover"
              />
            ) : null}
            <View className="absolute inset-0 items-center justify-center">
              <Text className="rounded-full bg-white/90 dark:bg-slate-800/90 px-4 py-2 font-medium text-xs text-navy dark:text-slate-100">
                Cambiar portada
              </Text>
            </View>
          </Pressable>
          <Pressable
            onPress={() => void chooseAvatar()}
            disabled={isProcessing || isSubmitting}
            accessibilityRole="button" accessibilityLabel="Cambiar foto de perfil"
            className="-mt-12 mb-7 items-center"
          >
            <View className="rounded-full border-4 border-white dark:border-slate-900"><Avatar uri={avatarUrl} name={profile.displayName} size={96} /></View>
            <Text className="mt-2 font-medium text-sm text-brand dark:text-rose-400">
              Cambiar foto
            </Text>
          </Pressable>
          <Controller
            control={control}
            name="username"
            render={({ field }) => (
              <FormField
                label="Nombre de usuario (@)"
                autoCapitalize="none"
                placeholder="Ej. alexcast19"
                value={field.value ?? ""}
                onChangeText={(t) => field.onChange(t.replace(/^@/, "").toLowerCase())}
                error={errors.username?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="displayName"
            render={({ field }) => (
              <FormField
                label="Nombre"
                value={field.value}
                onChangeText={field.onChange}
                error={errors.displayName?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="profession"
            render={({ field }) => (
              <FormField
                label="Profesión u ocupación"
                value={field.value}
                onChangeText={field.onChange}
                error={errors.profession?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="bio"
            render={({ field }) => (
              <FormField
                label="Biografía"
                multiline
                value={field.value}
                onChangeText={field.onChange}
                error={errors.bio?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="phone"
            render={({ field }) => (
              <FormField
                label="Teléfono (opcional)"
                keyboardType="phone-pad"
                value={field.value}
                onChangeText={field.onChange}
              />
            )}
          />
          <PeruLocationPicker
            region={region}
            city={city}
            onChange={(region, city) => {
              setValue("region", region, { shouldValidate: true });
              setValue("city", city, { shouldValidate: true });
            }}
          />
          <Controller
            control={control}
            name="serviceArea"
            render={({ field }) => (
              <FormField
                label="Zona de atención"
                value={field.value}
                onChangeText={field.onChange}
              />
            )}
          />
          <Controller
            control={control}
            name="availability"
            render={({ field }) => (
              <FormField
                label="Disponibilidad"
                value={field.value}
                onChangeText={field.onChange}
              />
            )}
          />
          {Boolean(submitError) && (
            <Text accessibilityRole="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-brand dark:text-rose-400 dark:bg-rose-950">
              {submitError}
            </Text>
          )}
          <PrimaryButton
            label="Guardar cambios"
            loading={isSubmitting}
            disabled={isProcessing}
            onPress={() => void submit()}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
