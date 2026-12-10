import { ALLOWED_MIME, MAX_BYTES, safeFileName, validateDoc } from './professional';

describe('verificación profesional', () => {
  it('limpia nombres de archivo peligrosos', () => {
    expect(safeFileName('../../Mi CV (final).pdf')).toBe('Mi_CV_final_.pdf');
    expect(safeFileName('Currículum Ñandú.pdf')).toBe('Curriculum_Nandu.pdf');
    expect(safeFileName('...')).toBe('documento');
    expect(safeFileName('a'.repeat(200) + '.pdf').length).toBeLessThanOrEqual(80);
  });

  it('acepta solo PDF e imágenes', () => {
    expect(ALLOWED_MIME).toContain('application/pdf');
    expect(validateDoc({ mimeType: 'application/pdf', size: 1000 })).toBeNull();
    expect(validateDoc({ mimeType: 'application/zip', size: 1000 })).not.toBeNull();
    expect(validateDoc({ mimeType: 'image/png', size: MAX_BYTES + 1 })).not.toBeNull();
  });
});
