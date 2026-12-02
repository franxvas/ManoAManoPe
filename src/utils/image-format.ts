export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const PHOTO_GUIDANCE = "JPG, PNG o WEBP · Hasta 8 MB por foto";
export type ImageContentType = "image/jpeg" | "image/png" | "image/webp";
export function imageType(bytes: Uint8Array): ImageContentType {
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES)
    throw new Error("Cada foto debe pesar como máximo 8 MB.");
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255)
    return "image/jpeg";
  if (
    [137, 80, 78, 71, 13, 10, 26, 10].every(
      (value, index) => bytes[index] === value,
    )
  )
    return "image/png";
  if (
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  )
    return "image/webp";
  throw new Error("Usa fotografías JPG, PNG o WEBP válidas.");
}
