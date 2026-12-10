import { zodResolver } from "@hookform/resolvers/zod";
import { router } from "expo-router";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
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

import { FormField } from "@/components/form-field";
import { PrimaryButton } from "@/components/primary-button";
import { useAuth } from "@/features/auth/auth-provider";
import { GoogleButton } from "@/features/auth/google-button";
import { goBackOr } from "@/utils/navigation";

const schema = z
  .object({
    name: z.string().min(3, "Ingresa tu nombre completo"),
    email: z.string().email("Ingresa un correo válido"),
    password: z.string().min(8, "Usa al menos 8 caracteres").regex(/[A-Za-z]/, "Incluye al menos una letra").regex(/\d/, "Incluye al menos un número"),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: "Las contraseñas no coinciden",
    path: ["confirmPassword"],
  });
type FormValues = z.infer<typeof schema>;

export default function SignupScreen() {
  const { signUp } = useAuth();
  const [confirmationSent, setConfirmationSent] = useState(false);
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });
  const submit = handleSubmit(async ({ name, email, password }) => {
    const result = await signUp(name.trim(), email.trim(), password);
    if (result.error) return setError("root", { message: result.error });
    if (result.needsConfirmation) return setConfirmationSent(true);
    router.replace("/(auth)/preferencias");
  });

  return (
    <SafeAreaView className="flex-1 bg-canvas dark:bg-slate-900">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerClassName="px-6 pb-8 pt-5"
          keyboardShouldPersistTaps="handled"
        >
          <Pressable onPress={() => goBackOr("/(auth)/welcome")}>
            <Text className="font-medium text-navy">← Volver</Text>
          </Pressable>
          <Text className="mb-8 mt-10 font-medium text-2xl text-navy">
            Crear cuenta
          </Text>
          {confirmationSent ? (
            <View className="rounded-2xl bg-green-50 dark:bg-emerald-950 p-5">
              <Text className="font-medium text-success dark:text-emerald-300">
                Cuenta creada. Revisa tu correo para confirmarla y luego inicia
                sesión.
              </Text>
              <Text
                className="mt-4 font-medium text-brand dark:text-rose-300"
                onPress={() => router.replace("/(auth)/login")}
              >
                Ir a iniciar sesión
              </Text>
            </View>
          ) : (
            <>
              {(["name", "email", "password", "confirmPassword"] as const).map(
                (name) => (
                  <Controller
                    key={name}
                    control={control}
                    name={name}
                    render={({ field }) => (
                      <FormField
                        label={
                          {
                            name: "Nombre completo",
                            email: "Correo electrónico",
                            password: "Contraseña",
                            confirmPassword: "Confirmar contraseña",
                          }[name]
                        }
                        autoCapitalize={name === "email" ? "none" : undefined}
                        keyboardType={
                          name === "email" ? "email-address" : undefined
                        }
                        secureTextEntry={
                          name.includes("Password") || name === "password"
                        }
                        value={field.value}
                        onBlur={field.onBlur}
                        onChangeText={field.onChange}
                        error={errors[name]?.message}
                      />
                    )}
                  />
                ),
              )}
              {errors.root?.message && (
                <Text className="mb-4 rounded-xl bg-red-50 dark:bg-rose-950 p-3 font-sans text-sm text-brand dark:text-rose-300">
                  {errors.root.message}
                </Text>
              )}
              <PrimaryButton
                label="Crear cuenta"
                loading={isSubmitting}
                onPress={() => void submit()}
              />
              <GoogleButton onError={(message) => setError("root", { message })} />
              <Text className="mt-5 text-center font-sans text-muted">
                Al continuar aceptas los términos y la política de privacidad.
              </Text>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
