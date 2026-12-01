import { Ionicons } from '@expo/vector-icons';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/screen-header';
import { useAppTheme } from '@/constants/theme';

const faqs = [
  ['¿Cómo hago un trato?', 'Contacta desde una publicación, conversa y envía una oferta. Cuando la otra persona acepta, se registra el acuerdo.'],
  ['¿MANO A MANO.PE procesa pagos?', 'No. Por ahora el trato representa un acuerdo; coordina el pago y la entrega con responsabilidad.'],
  ['¿Cómo publico un servicio?', 'Pulsa el botón rojo +, elige Servicio, completa los datos y añade fotos antes de publicar.'],
  ['¿Cómo reporto un problema?', 'Conserva la conversación y los detalles del trato. El canal de soporte se habilitará en la configuración de producción.'],
];

export default function HelpScreen() {
  const theme = useAppTheme();

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.background }}>
      <ScreenHeader title="Centro de ayuda" showBack />
      <ScrollView contentContainerClassName="p-5 pb-10">
        <View
          style={{
            marginBottom: 20,
            alignItems: 'center',
            borderRadius: 24,
            backgroundColor: theme.isDark ? '#1E3A8A' : '#0B2D5D',
            padding: 24,
          }}
        >
          <Ionicons name="help-buoy-outline" size={36} color="#FFFFFF" />
          <Text style={{ color: '#FFFFFF' }} className="mt-3 font-display text-2xl">
            Estamos para ayudarte
          </Text>
          <Text style={{ color: 'rgba(255,255,255,0.75)' }} className="mt-2 text-center font-sans text-sm">
            Respuestas rápidas para comprar, ofrecer y negociar con confianza.
          </Text>
        </View>
        {faqs.map(([question, answer]) => (
          <View
            key={question}
            style={{
              marginBottom: 12,
              borderRadius: 16,
              backgroundColor: theme.surface,
              borderWidth: theme.isDark ? 1 : 0,
              borderColor: theme.border,
              padding: 20,
            }}
          >
            <Text style={{ color: theme.navy }} className="font-display text-lg">
              {question}
            </Text>
            <Text style={{ color: theme.muted }} className="mt-2 font-sans text-sm leading-6">
              {answer}
            </Text>
          </View>
        ))}
        <View
          style={{
            marginTop: 8,
            flexDirection: 'row',
            alignItems: 'flex-start',
            borderRadius: 16,
            backgroundColor: theme.isDark ? '#3B280D' : '#FFFBEB',
            padding: 16,
          }}
        >
          <Ionicons name="shield-checkmark-outline" size={22} color={theme.rating} />
          <Text style={{ color: theme.text }} className="ml-3 flex-1 font-sans text-xs leading-5">
            Reúnete en lugares seguros, revisa la reputación del perfil y nunca compartas códigos de verificación.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}