import { useState } from "react";
import { createURL } from "expo-linking";
import { Platform, Share, Text, View } from "react-native";
import { PrimaryButton } from "@/components/primary-button";

export function ShareProfileButton({ id, name }: { id: string; name: string }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function share() {
    setMessage("");
    setBusy(true);
    const url = createURL("/profile/" + encodeURIComponent(id));
    try {
      if (Platform.OS === "web") {
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(url);
          setMessage("Enlace del perfil copiado");
        } else {
          setMessage(url);
        }
      } else {
        await Share.share({
          title: "Perfil de " + name,
          message: name + " en Mano a Mano PE\n" + url,
        });
      }
    } catch {
      setMessage("No se pudo compartir. Inténtalo otra vez.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <View className="gap-2">
      <PrimaryButton
        label={Platform.OS === "web" ? "Copiar enlace del perfil" : "Compartir perfil"}
        variant="outline"
        loading={busy}
        onPress={() => void share()}
      />
      {!!message && (
        <Text selectable accessibilityLiveRegion="polite" className="text-sm text-muted dark:text-slate-300">
          {message}
        </Text>
      )}
    </View>
  );
}
