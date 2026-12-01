import { colors, listingColors, themeColors } from './theme';

function luminance(hex: string) {
  const channels = hex.slice(1).match(/../g)!.map((channel) => {
    const value = parseInt(channel, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const [red = 0, green = 0, blue = 0] = channels;
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

function contrast(foreground: string, background: string) {
  const first = luminance(foreground), second = luminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

test.each(['light', 'dark'] as const)('los textos se leen sobre el fondo y las tarjetas en %s', (mode) => {
  const theme = themeColors[mode];
  for (const foreground of [theme.text, theme.navy, theme.muted, theme.danger, theme.success]) {
    for (const background of [theme.background, theme.surface]) {
      expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
    }
  }
  expect(contrast(colors.white, theme.primary)).toBeGreaterThanOrEqual(4.5);
});

test('el botón principal mantiene el texto blanco legible', () => {
  expect(contrast(colors.white, colors.red)).toBeGreaterThanOrEqual(4.5);
});

test.each(Object.entries(listingColors))('la etiqueta %s conserva un par de colores legible', (_, palette) => {
  expect(contrast(palette.foreground, palette.background)).toBeGreaterThanOrEqual(4.5);
});
