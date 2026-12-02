import { useThemeColors } from '@/hooks/use-theme-colors';
import type { ThemeColors } from '@/constants/theme';
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Image, Alert, ActionSheetIOS, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { usePhotoPicker } from '@/hooks/use-photo-picker';
import { PHOTO_GUIDANCE } from '@/utils/image-format';
import { agregarAlquiler } from '../../src/features/recursos/recursosStore';

export default function NuevoAlquilerScreen() {
  const theme = useThemeColors();
  const styles = createStyles(theme);
  const router = useRouter();
  const [objeto, setObjeto] = useState('');
  const [precio, setPrecio] = useState('');
  const [garantia, setGarantia] = useState('');
  const [condiciones, setCondiciones] = useState('');
  const [propietario, setPropietario] = useState('');
  const [fotoUri, setFotoUri] = useState<string>('');
  const [photoError, setPhotoError] = useState('');
  const { pick, isProcessing } = usePhotoPicker(setPhotoError);

  const limpiarFormulario = () => {
    setObjeto('');
    setPrecio('');
    setGarantia('');
    setCondiciones('');
    setPropietario('');
    setFotoUri('');
  };

  const handleVolver = () => {
    limpiarFormulario();
    router.back();
  };

  const tomarFoto = async () => {
    const [foto] = await pick('camera', { allowsEditing: true, aspect: [1, 1] });
    if (foto) setFotoUri(foto.uri);
  };
  const seleccionarDeGaleria = async () => {
    const [foto] = await pick('library', { allowsEditing: true, aspect: [1, 1] });
    if (foto) setFotoUri(foto.uri);
  };

  // Menú para elegir entre Cámara o Galería
  const elegirFuenteImagen = () => {
    if (Platform.OS === 'web') return void seleccionarDeGaleria();
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Cancelar', 'Tomar foto', 'Elegir de la galería'],
          cancelButtonIndex: 0,
        },
        (buttonIndex) => {
          if (buttonIndex === 1) tomarFoto();
          else if (buttonIndex === 2) seleccionarDeGaleria();
        }
      );
    } else {
      Alert.alert(
        'Agregar Fotografía',
        'Selecciona una opción',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Tomar foto', onPress: tomarFoto },
          { text: 'Elegir de la galería', onPress: seleccionarDeGaleria },
        ],
        { cancelable: true }
      );
    }
  };

  const handleGuardar = () => {
    if (isProcessing) return;
    if (!objeto || !propietario) {
      Alert.alert('Campos incompletos', 'Por favor ingresa al menos tu nombre y el objeto.');
      return;
    }

    agregarAlquiler({
      titulo: objeto,
      precio: precio ? `${precio} por día` : 'A tratar',
      garantia: garantia ? `${garantia} de garantía` : 'Sin garantía',
      condiciones: condiciones || 'Sin condiciones específicas',
      propietario,
      foto: fotoUri || 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=400'
    });

    limpiarFormulario();
    router.back();
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={handleVolver} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.navy} />
          <Text className="text-ink" style={styles.backText}>Regresar</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <View style={styles.cardWrapper}>
          <Text className="text-ink" style={styles.title}>Nuevo Alquiler</Text>
          
          <Text className="text-ink" style={styles.label}>Tu Nombre (Propietario)</Text>
          <TextInput placeholderTextColor={theme.muted} className="text-ink" style={styles.input} placeholder="Ej. Kelvin Smith" value={propietario} onChangeText={setPropietario} />

          <Text className="text-ink" style={styles.label}>Objeto o vehículo</Text>
          <TextInput placeholderTextColor={theme.muted} className="text-ink" style={styles.input} placeholder="Ej. Taladro, Moto..." value={objeto} onChangeText={setObjeto} />

          <Text className="text-ink" style={styles.label}>Fotografía (Formato Cuadrado)</Text>
          <TouchableOpacity disabled={isProcessing} style={styles.photoButton} onPress={elegirFuenteImagen}>
            {fotoUri ? (
              <Image source={{ uri: fotoUri }} style={styles.previewImage} />
            ) : (
              <>
                <Ionicons name="camera-outline" size={28} color={theme.navy} />
                <Text className="text-ink" style={styles.photoButtonText}>Toca para tomar foto o elegir de galería</Text>
              </>
            )}
          </TouchableOpacity>
          <Text className="text-ink" style={styles.photoCount}>{isProcessing ? 'Preparando fotografía…' : PHOTO_GUIDANCE}</Text>
          {!!photoError && <Text className="text-ink" accessibilityRole="alert" style={{ color: theme.danger }}>{photoError}</Text>}

          <Text className="text-ink" style={styles.label}>Precio (por día)</Text>
          <TextInput placeholderTextColor={theme.muted} className="text-ink" style={styles.input} placeholder="Ej. 40" keyboardType="numeric" value={precio} onChangeText={setPrecio} />

          <Text className="text-ink" style={styles.label}>Garantía</Text>
          <TextInput placeholderTextColor={theme.muted} className="text-ink" style={styles.input} placeholder="Ej. 100" keyboardType="numeric" value={garantia} onChangeText={setGarantia} />

          <Text className="text-ink" style={styles.label}>Condiciones</Text>
          <TextInput placeholderTextColor={theme.muted} className="text-ink" style={styles.input} placeholder="Ej. Presentar DNI" value={condiciones} onChangeText={setCondiciones} />

          <TouchableOpacity disabled={isProcessing} style={styles.submitButton} onPress={handleGuardar}>
            <Text className="text-ink" style={styles.submitButtonText}>Guardar y Publicar</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeColors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: theme.background },
  topBar: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 },
  backButton: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backText: { fontSize: 15, fontWeight: '600', color: theme.navy },
  scrollContainer: { padding: 16, alignItems: 'center', justifyContent: 'center', paddingBottom: 40 },
  cardWrapper: { width: '100%', maxWidth: 500, backgroundColor: theme.surface, borderRadius: 16, padding: 20, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 6, elevation: 3 },
  title: { fontSize: 22, fontWeight: 'bold', color: theme.navy, marginBottom: 16, textAlign: 'center' },
  label: { fontSize: 14, fontWeight: '600', color: theme.text, marginBottom: 6, marginTop: 12 },
  input: { borderWidth: 1, borderColor: theme.border, borderRadius: 10, padding: 12, fontSize: 14, backgroundColor: theme.surface, color: theme.text },
  photoButton: { borderWidth: 1.5, borderColor: theme.border, borderStyle: 'dashed', borderRadius: 10, width: '100%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.soft, marginTop: 4, overflow: 'hidden' },
  photoButtonText: { color: theme.navy, fontWeight: '600', fontSize: 13, marginTop: 8, textAlign: 'center', paddingHorizontal: 10 },
  previewImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  photoCount: { fontSize: 12, color: theme.muted, marginTop: 6, fontStyle: 'italic', textAlign: 'right' },
  submitButton: { backgroundColor: '#dc2626', borderRadius: 10, padding: 16, alignItems: 'center', marginTop: 24 },
  submitButtonText: { color: '#ffffff', fontWeight: 'bold', fontSize: 16 }
});