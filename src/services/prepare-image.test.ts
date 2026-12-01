import { Image } from "react-native";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { prepareImage } from "./prepare-image";
jest.mock("expo-image-manipulator", () => ({
  ImageManipulator: { manipulate: jest.fn() },
  SaveFormat: { JPEG: "jpeg", PNG: "png" },
}));
const jpeg = (size = 32) => {
  const bytes = new Uint8Array(size);
  bytes.set([255, 216, 255]);
  return bytes.buffer;
};
const png = (size = 32) => {
  const bytes = new Uint8Array(size);
  bytes.set([137, 80, 78, 71, 13, 10, 26, 10]);
  return bytes.buffer;
};
const originalFetch = globalThis.fetch;
let getSize: jest.SpyInstance;
const rendered = { saveAsync: jest.fn(), release: jest.fn() };
const context = {
  reset: jest.fn(),
  resize: jest.fn(),
  renderAsync: jest.fn(),
  release: jest.fn(),
};
beforeEach(() => {
  jest.clearAllMocks();
  getSize = jest.spyOn(Image, "getSize").mockImplementation((_uri, success) => {
    success?.(3200, 1600);
    return Promise.resolve({ width: 3200, height: 1600 });
  });
  context.renderAsync.mockResolvedValue(rendered);
  jest
    .mocked(ImageManipulator.manipulate)
    .mockReturnValue(
      context as unknown as ReturnType<typeof ImageManipulator.manipulate>,
    );
  rendered.saveAsync.mockResolvedValue({
    uri: "file:optimized",
    width: 1600,
    height: 800,
  });
});
afterEach(() => {
  getSize.mockRestore();
  globalThis.fetch = originalFetch;
});
function responses(...buffers: ArrayBuffer[]) {
  const mock = jest.fn();
  buffers.forEach((buffer) =>
    mock.mockResolvedValueOnce({ ok: true, arrayBuffer: async () => buffer }),
  );
  globalThis.fetch = mock;
  return mock;
}
test("rechaza más de 8 MB y un archivo disfrazado de JPG antes de comprimir", async () => {
  const fetch = responses(new Uint8Array([71, 73, 70, 56]).buffer);
  await expect(
    prepareImage("photo.jpg", { fileSize: 8388609 }),
  ).rejects.toThrow("8 MB");
  expect(fetch).not.toHaveBeenCalled();
  await expect(prepareImage("photo.jpg")).rejects.toThrow();
  expect(ImageManipulator.manipulate).not.toHaveBeenCalled();
});
test("conserva fotos pequeñas válidas sin volver a codificarlas", async () => {
  getSize.mockImplementation((_uri, success) => {
    success?.(800, 600);
  });
  responses(jpeg());
  expect(await prepareImage("blob:small")).toMatchObject({
    uri: "blob:small",
    contentType: "image/jpeg",
    fileSize: 32,
  });
  expect(ImageManipulator.manipulate).not.toHaveBeenCalled();
});
test("reduce resolución y peso antes de devolver una vista previa", async () => {
  responses(jpeg(3 * 1024 * 1024), jpeg(1000));
  const photo = await prepareImage("blob:large");
  expect(context.resize).toHaveBeenCalledWith({ width: 1600, height: 800 });
  expect(photo).toMatchObject({
    uri: "file:optimized",
    fileSize: 1000,
    originalSize: 3145728,
    contentType: "image/jpeg",
  });
  expect(rendered.release).toHaveBeenCalledTimes(1);
  expect(context.release).toHaveBeenCalledTimes(1);
});
test("mantiene transparencia de PNG y calcula el tipo real de salida", async () => {
  responses(png(), png(100));
  expect(await prepareImage("blob:transparent")).toMatchObject({
    contentType: "image/png",
    extension: "png",
  });
  expect(rendered.saveAsync).toHaveBeenCalledWith(
    expect.objectContaining({ format: SaveFormat.PNG }),
  );
});
test("no acepta una compresión que todavía supere 2 MB", async () => {
  responses(jpeg(), ...Array.from({ length: 4 }, () => jpeg(3 * 1024 * 1024)));
  await expect(prepareImage("blob:large")).rejects.toThrow("demasiado pesada");
  expect(context.release).toHaveBeenCalledTimes(1);
});
test("explica un fallo de lectura y no intenta subir el archivo", async () => {
  globalThis.fetch = jest.fn().mockResolvedValue({ ok: false });
  await expect(prepareImage("blob:missing")).rejects.toThrow();
  expect(ImageManipulator.manipulate).not.toHaveBeenCalled();
});
