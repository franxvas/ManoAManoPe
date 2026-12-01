import { Ionicons } from '@expo/vector-icons';

/**
 * Insignia azul de perfil verificado (estilo Facebook / YouTube) para mostrar junto al nombre.
 */
export function VerifiedBadge({ size = 18 }: { size?: number }) {
  return (
    <Ionicons
      name="checkmark-circle"
      size={size}
      color="#1877F2"
      style={{ marginLeft: 6 }}
      accessibilityLabel="Perfil verificado"
    />
  );
}
