import { RobotoCondensed_700Bold } from "@expo-google-fonts/roboto-condensed";
import "../global.css";
import {
  Inter_400Regular,
  Inter_600SemiBold,
  useFonts as useInterFonts,
} from "@expo-google-fonts/inter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { Image } from "expo-image";
import { cssInterop, vars, colorScheme as nativeWindTheme } from "nativewind";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Platform, View, useColorScheme } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider } from "@/features/auth/auth-provider";
import { AccountGate } from "@/features/cuenta/account-gate";
import { LocationProvider } from "@/features/location/location-provider";

cssInterop(Image, { className: "style" });
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  useEffect(() => {
    if (Platform.OS !== "web") nativeWindTheme.set("system");
  }, []);
  useEffect(() => {
    if (Platform.OS === "web") nativeWindTheme.set(colorScheme === "dark" ? "dark" : "light");
  }, [colorScheme]);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
      }),
  );
  const [interLoaded, interError] = useInterFonts({ Inter_400Regular, Inter_600SemiBold, RobotoCondensed_700Bold });
  const ready = interLoaded || Boolean(interError);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;

  return (
    <GestureHandlerRootView
      style={{
        flex: 1,
        backgroundColor: colorScheme === "dark" ? "#0F172A" : "#F4F5F7",
      }}
    >
      <View className="flex-1" style={vars(colorScheme === "dark" ? {
        "--color-navy": "226 232 240",
        "--color-canvas": "15 23 42",
        "--color-ink": "248 250 252",
        "--color-muted": "148 163 184",
        "--color-line": "51 65 85",
      } : {
        "--color-navy": "30 41 59",
        "--color-canvas": "250 250 250",
        "--color-ink": "15 23 42",
        "--color-muted": "100 116 139",
        "--color-line": "226 232 240",
      })}>
      <SafeAreaProvider
        style={{
          flex: 1,
          width: "100%",
          maxWidth: Platform.OS === "web" ? 760 : undefined,
          alignSelf: "center",
        }}
      >
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <LocationProvider>
              <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
              <AccountGate>
              <Stack
                screenOptions={{
                  headerShown: false,
                  animation: "slide_from_right",
                  contentStyle: { backgroundColor: colorScheme === "dark" ? "#0F172A" : "#FAFAFA" },
                }}
              >
                <Stack.Screen name="index" options={{ animation: "fade" }} />
                <Stack.Screen name="(auth)" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="listing/[id]" />
                <Stack.Screen name="conversation/[id]" />
                <Stack.Screen name="publish/[type]" />
                <Stack.Screen name="notifications" />
                <Stack.Screen
                  name="search"
                  options={{
                    presentation: "modal",
                    animation: "slide_from_bottom",
                  }}
                />
              </Stack>
              </AccountGate>
            </LocationProvider>
          </AuthProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
      </View>
    </GestureHandlerRootView>
  );
}
