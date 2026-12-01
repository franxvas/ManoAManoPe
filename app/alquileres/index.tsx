import { useThemeColors } from '@/hooks/use-theme-colors';
import type { ThemeColors } from '@/constants/theme';
import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { getAlquileres, Recurso } from '../../src/features/recursos/recursosStore';

export default function AlquileresScreen() {
  const theme = useThemeColors();
  const styles = createStyles(theme);
  const router = useRouter();
  const [alquileres, setAlquileres] = useState<Recurso[]>([]);

  useFocusEffect(
    useCallback(() => {
      setAlquileres(getAlquileres());
    }, [])
  );

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text className="text-ink" style={styles.title}>Alquileres Disponibles</Text>
          <Text className="text-ink" style={styles.subtitle}>Encuentra herramientas, vehículos y más.</Text>
        </View>
        <TouchableOpacity style={styles.addButton} onPress={() => router.push('/alquileres/nuevo')}>
          <Text className="text-ink" style={styles.addButtonText}>+ Publicar</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {alquileres.map((item) => (
          <TouchableOpacity 
            key={item.id} 
            style={styles.card}
            onPress={() => router.push(`/alquileres/${item.id}`)}
          >
            <Image source={{ uri: item.foto }} style={styles.cardImage} />
            <View style={styles.cardBody}>
              <Text className="text-ink" style={styles.cardTitle}>{item.titulo}</Text>
              <Text className="text-ink" style={styles.cardPrice}>{item.precio}</Text>
              <Text className="text-ink" style={styles.cardOwner}>Publicado por: {item.propietario}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background, paddingHorizontal: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, marginTop: 12 },
  title: { fontSize: 20, fontWeight: 'bold', color: theme.navy },
  subtitle: { fontSize: 13, color: theme.muted },
  addButton: { backgroundColor: '#dc2626', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8 },
  addButtonText: { color: '#ffffff', fontWeight: 'bold', fontSize: 14 },
  scrollContent: { paddingBottom: 24 },
  card: { backgroundColor: theme.surface, borderRadius: 12, marginBottom: 16, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4, elevation: 3 },
  cardImage: { width: '100%', height: 150, backgroundColor: theme.soft },
  cardBody: { padding: 16 },
  cardTitle: { fontSize: 16, fontWeight: 'bold', color: theme.text, marginBottom: 4 },
  cardPrice: { fontSize: 15, fontWeight: '600', color: theme.success, marginBottom: 4 },
  cardOwner: { fontSize: 12, color: theme.muted }
});