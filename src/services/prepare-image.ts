import { Image } from "react-native";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { imageType, MAX_IMAGE_BYTES } from "@/utils/image-format";
import { readImage } from "./images";
export interface PreparedImage {
  uri: string;
  width: number;
  height: number;
  fileSize: number;
  originalSize: number;
  contentType: "image/jpeg" | "image/png" | "image/webp";
  extension: string;
  base64?: string;
}
const TARGET_BYTES = 2 * 1024 * 1024;
const MAX_DIMENSION = 1600;
export async function prepareImage(
  uri: string,
  options: { fileSize?: number; base64?: boolean } = {},
): Promise<PreparedImage> {
  if (options.fileSize && options.fileSize > MAX_IMAGE_BYTES)
    throw new Error("Cada foto debe pesar como máximo 8 MB.");
  const source = await readImage(uri);
  let dimensions;
  try {
    dimensions = await new Promise<{ width: number; height: number }>(
      (resolve, reject) =>
        Image.getSize(
          uri,
          (width, height) => resolve({ width, height }),
          reject,
        ),
    );
  } catch {
    throw new Error(
      "No pudimos abrir la imagen. Selecciona una fotografía válida.",
    );
  }
  const { width, height } = dimensions;
  if (!width || !height || !Number.isFinite(width) || !Number.isFinite(height))
    throw new Error("La fotografía tiene dimensiones inválidas.");
  if (
    source.buffer.byteLength <= TARGET_BYTES &&
    Math.max(width, height) <= MAX_DIMENSION &&
    !options.base64
  ) {
    return {
      uri,
      width,
      height,
      fileSize: source.buffer.byteLength,
      originalSize: source.buffer.byteLength,
      contentType: source.contentType,
      extension: source.extension,
    };
  }
  const format =
    source.contentType === "image/jpeg" ? SaveFormat.JPEG : SaveFormat.PNG;
  let limit = Math.min(MAX_DIMENSION, Math.max(width, height));
  const context = ImageManipulator.manipulate(uri);
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      context.reset();
      const ratio = Math.min(1, limit / Math.max(width, height));
      if (ratio < 1)
        context.resize({
          width: Math.max(1, Math.round(width * ratio)),
          height: Math.max(1, Math.round(height * ratio)),
        });
      const rendered = await context.renderAsync();
      try {
        const result = await rendered.saveAsync({
          format,
          compress: format === SaveFormat.JPEG ? 0.8 : 1,
          base64: options.base64,
        });
        const response = await fetch(result.uri);
        if (!response.ok)
          throw new Error("No pudimos leer la fotografía optimizada.");
        const buffer = await response.arrayBuffer();
        if (buffer.byteLength <= TARGET_BYTES) {
          const contentType = imageType(new Uint8Array(buffer));
          return {
            uri: result.uri,
            width: result.width,
            height: result.height,
            fileSize: buffer.byteLength,
            originalSize: source.buffer.byteLength,
            contentType,
            extension:
              contentType === "image/png"
                ? "png"
                : contentType === "image/webp"
                  ? "webp"
                  : "jpg",
            base64: result.base64,
          };
        }
      } finally {
        rendered.release();
      }
      limit = Math.max(1, Math.floor(limit * 0.75));
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("No pudimos leer"))
      throw error;
    throw new Error(
      "No pudimos optimizar esta foto. Selecciona otra fotografía.",
    );
  } finally {
    context.release();
  }
  throw new Error(
    "La foto sigue siendo demasiado pesada. Selecciona una imagen más pequeña.",
  );
}
