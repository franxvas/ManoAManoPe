import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

/**
 * Etiquetas de verificación aprobadas por un administrador: profesional (CV y certificados) y negocio (RUC / licencia).
 * La insignia azul de identidad (DNI) se muestra aparte con VerifiedBadge.
 */
export function VerificationLabels({ professional, business }: { professional?: boolean; business?: boolean }) {
  if (!professional && !business) return null;
  return (
    <View className="mt-2 flex-row flex-wrap gap-2">
      {professional && <Label icon="ribbon-outline" text="Profesional verificado" />}
      {business && <Label icon="storefront-outline" text="Negocio verificado" />}
    </View>
  );
}

function Label({ icon, text }: { icon: 'ribbon-outline' | 'storefront-outline'; text: string }) {
  return (
    <View
      accessible
      accessibilityLabel={text}
      className="flex-row items-center gap-1 self-start rounded-full bg-blue-50 px-2.5 py-1 dark:bg-blue-950"
    >
      <Ionicons name={icon} size={13} color="#1877F2" />
      <Text className="text-[11px] font-medium text-blue-700 dark:text-blue-300">{text}</Text>
    </View>
  );
}
