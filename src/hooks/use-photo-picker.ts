import * as ImagePicker from "expo-image-picker";
import { useRef, useState } from "react";
import { Platform } from "react-native";
import { prepareImage, type PreparedImage } from "@/services/prepare-image";
interface PickOptions {
  limit?: number;
  allowsEditing?: boolean;
  aspect?: [number, number];
  base64?: boolean;
}
export function usePhotoPicker(onError: (message: string) => void) {
  const lock = useRef(false);
  const [isProcessing, setProcessing] = useState(false);
  async function pick(
    source: "library" | "camera",
    options: PickOptions = {},
  ): Promise<PreparedImage[]> {
    const limit = options.limit ?? 1;
    if (lock.current || limit <= 0) return [];
    lock.current = true;
    setProcessing(true);
    onError("");
    try {
      if (Platform.OS !== "web") {
        const permission =
          source === "camera"
            ? await ImagePicker.requestCameraPermissionsAsync()
            : await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted)
          throw new Error(
            source === "camera"
              ? "Permite el acceso a la cámara para tomar una foto."
              : "Permite el acceso a tus fotos para poder añadirlas.",
          );
      }
      const settings: ImagePicker.ImagePickerOptions = {
        mediaTypes: ["images"],
        quality: 1,
        allowsEditing: options.allowsEditing,
        aspect: options.aspect,
      };
      const result =
        source === "camera"
          ? await ImagePicker.launchCameraAsync(settings)
          : await ImagePicker.launchImageLibraryAsync({
              ...settings,
              allowsMultipleSelection: limit > 1 && !options.allowsEditing,
              selectionLimit: limit,
            });
      if (result.canceled) return [];
      const prepared: PreparedImage[] = [];
      for (const asset of result.assets.slice(0, limit))
        prepared.push(
          await prepareImage(asset.uri, {
            fileSize: asset.fileSize,
            base64: options.base64,
          }),
        );
      return prepared;
    } catch (error) {
      onError(
        error instanceof Error
          ? error.message
          : "No pudimos preparar la fotografía. Inténtalo otra vez.",
      );
      return [];
    } finally {
      lock.current = false;
      setProcessing(false);
    }
  }
  return { pick, isProcessing };
}
