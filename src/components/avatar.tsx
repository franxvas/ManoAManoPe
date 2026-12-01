import { Image } from "expo-image";
import { useState } from "react";
import { View, Text } from "react-native";

export function Avatar({ uri, name, size = 44 }: { uri?: string; name: string; size?: number }) {
  const [failedUri, setFailedUri] = useState<string>();
  if (uri && failedUri !== uri) {
    return <Image source={{ uri }} accessibilityLabel={"Foto de " + name} onError={() => setFailedUri(uri)} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" transition={180} />;
  }
  return (
    <View accessibilityLabel={"Perfil de " + name} className="items-center justify-center bg-navy dark:bg-slate-700" style={{ width: size, height: size, borderRadius: size / 2 }}>
      <Text className="font-display text-lg text-white">{name.trim().slice(0, 1).toUpperCase() || "?"}</Text>
    </View>
  );
}
